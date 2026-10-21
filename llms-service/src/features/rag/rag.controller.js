const { pool } = require('../../lib/postgres');
const RepoDesign = require('../../model/repoDesign.model');
const { embedTexts, embedQuery, chat } = require('./rag.llm');

function chunkText(text, size = 1200, overlap = 200) {
  const chunks = [];
  if (!text) return chunks;
  let i = 0;
  while (i < text.length) {
    chunks.push(text.slice(i, i + size));
    i += size - overlap;
    if (i + overlap >= text.length) break;
  }
  return chunks;
}

async function indexRepo(req, res) {
  try {
    const { projectId } = req.body || {};
    const ownerId = req.user.userId;
    if (!projectId) return res.status(400).json({ message: 'projectId required' });

    const doc = await RepoDesign.findOne({ ownerId, projectId }).lean();
    if (!doc) return res.status(404).json({ message: 'repo not found' });

    // collect file contents (files may be stored as an object keyed by path or an array)
    const files = [];
    const addFile = (path, content) => {
      files.push({ path: path || 'file', content: typeof content === 'string' ? content : (content && (content.content || content.code)) || '' });
    };
    const collect = (container, prefix) => {
      if (!container) return;
      if (Array.isArray(container)) {
        for (const f of container) {
          addFile(prefix ? prefix + '/' + (f.path || f.name || 'file') : (f.path || f.name || 'file'), f.content || f.code || f);
        }
      } else if (typeof container === 'object') {
        for (const [k, v] of Object.entries(container)) {
          addFile(prefix ? prefix + '/' + k : k, v);
        }
      }
    };
    collect(doc.files, '');
    if (Array.isArray(doc.collections_files)) {
      for (const c of doc.collections_files) {
        collect(c.files, c.name || 'collection');
      }
    }

    // clear old embeddings
    await pool.query('DELETE FROM code_embeddings WHERE project_id = $1 AND owner_id = $2', [projectId, ownerId]);

    const rows = [];
    for (const f of files) {
      const text = `File: ${f.path}\n\n${f.content}`;
      const chunks = chunkText(text);
      if (chunks.length === 0) continue;
      const vectors = await embedTexts(chunks);
      for (let i = 0; i < chunks.length; i++) {
        rows.push([projectId, ownerId, f.path, i, chunks[i], JSON.stringify(vectors[i])]);
      }
    }

    for (const r of rows) {
      await pool.query(
        'INSERT INTO code_embeddings (project_id, owner_id, file_path, chunk_index, chunk_text, embedding) VALUES ($1,$2,$3,$4,$5,$6)',
        r
      );
    }

    res.json({ message: 'indexed', chunks: rows.length, files: files.length });
  } catch (err) {
    console.error('indexRepo error', err);
    res.status(500).json({ message: 'indexing failed', error: err.message });
  }
}

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
}

/** How many prior turns are replayed to the model — enough for continuity, bounded for cost. */
const MAX_HISTORY_MESSAGES = 12;
const MAX_HISTORY_CHARS = 8000;

/**
 * Keeps only the usable prior turns of a conversation: the two known roles, string text, capped in
 * length and count. Anything else in the payload is dropped rather than passed to the model.
 */
function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  const turns = [];
  for (const entry of history) {
    if (!entry || typeof entry !== 'object') continue;
    if (entry.role !== 'user' && entry.role !== 'assistant') continue;
    if (typeof entry.content !== 'string') continue;
    const content = entry.content.trim().slice(0, MAX_HISTORY_CHARS);
    if (!content) continue;
    turns.push({ role: entry.role, content });
  }
  return turns.slice(-MAX_HISTORY_MESSAGES);
}

async function queryRepo(req, res) {
  try {
    const { projectId, question, topK = 5, history } = req.body || {};
    const ownerId = req.user.userId;
    if (!projectId || !question) return res.status(400).json({ message: 'projectId and question required' });

    const qVec = await embedQuery(question);
    const result = await pool.query(
      'SELECT file_path, chunk_text, embedding FROM code_embeddings WHERE project_id = $1 AND owner_id = $2',
      [projectId, ownerId]
    );

    const scored = result.rows.map((r) => ({
      file_path: r.file_path,
      chunk_text: r.chunk_text,
      score: cosine(qVec, r.embedding),
    }));
    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, topK);

    const context = top.map((t, i) => `### Chunk ${i + 1} (${t.file_path})\n${t.chunk_text}`).join('\n\n');
    const instructions = `You are a helpful assistant answering questions about a codebase. Use the provided context to answer. If the answer is not in the context, say you don't know. Earlier turns of this conversation are included below so you can follow along — treat them as background and answer the latest question.\nRespond in well-structured Markdown: use headings, bullet lists, and code blocks where helpful.\n\nContext:\n${context}`;

    // Prior turns go between the instructions and the new question, so every answer stays aware of
    // what was already asked and said in this conversation.
    const messages = [
      { role: 'system', content: instructions },
      ...sanitizeHistory(history),
      { role: 'user', content: question },
    ];

    const answer = await chat(messages);

    res.json({ answer, sources: top.map((t) => ({ file_path: t.file_path, score: t.score })) });
  } catch (err) {
    console.error('queryRepo error', err);
    res.status(500).json({ message: 'query failed', error: err.message });
  }
}

module.exports = { indexRepo, queryRepo };
