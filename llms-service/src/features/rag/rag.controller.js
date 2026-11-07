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
    const { projectId, files: providedFiles } = req.body || {};
    const ownerId = req.user.userId;
    if (!projectId) return res.status(400).json({ message: 'projectId required' });

    let files = [];

    if (Array.isArray(providedFiles) && providedFiles.length > 0) {
      for (const f of providedFiles) {
        if (!f) continue;
        const path = f.path || f.name || 'file';
        const content = typeof f.content === 'string' ? f.content : (f.code && typeof f.code === 'string' ? f.code : '');
        if (content) {
          files.push({ path, content });
        }
      }
    } else {
      const doc = await RepoDesign.findOne({ ownerId, projectId }).lean();
      if (!doc) return res.status(404).json({ message: 'repo not found' });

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
    }

    // PostgreSQL TEXT rejects NUL bytes. Repositories often contain binary assets with unusual
    // extensions, so omit those files instead of allowing one binary blob to fail the whole index.
    const filesWithText = files
      .map((file) => ({ ...file, content: typeof file.content === 'string' ? file.content : String(file.content ?? '') }))
      .filter((file) => !file.content.includes('\0'));
    const filesSkippedBinary = files.length - filesWithText.length;

    if (filesWithText.length === 0) {
      return res.status(400).json({
        success: false,
        message: filesSkippedBinary > 0
          ? 'No text files found to index; binary files containing NUL bytes were skipped'
          : 'no indexable files provided',
        filesSkippedBinary,
      });
    }

    // Build the complete replacement before touching the currently usable index. Embedding calls
    // can fail (for example, because of a transient provider limit); in that case the old index
    // stays intact instead of leaving the repository partially indexed.
    const documents = filesWithText.flatMap((file) => chunkText(`File: ${file.path}\n\n${file.content}`)
      .map((text, chunkIndex) => ({ filePath: file.path, chunkIndex, text })));
    if (documents.length === 0) {
      return res.status(400).json({ success: false, message: 'no indexable chunks provided' });
    }

    const vectors = [];
    const EMBEDDING_BATCH_SIZE = 64;
    for (let i = 0; i < documents.length; i += EMBEDDING_BATCH_SIZE) {
      vectors.push(...await embedTexts(documents.slice(i, i + EMBEDDING_BATCH_SIZE).map((document) => document.text)));
    }
    if (vectors.length !== documents.length) {
      throw new Error(`Embedding provider returned ${vectors.length} vectors for ${documents.length} chunks`);
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM code_embeddings WHERE project_id = $1 AND owner_id = $2', [projectId, ownerId]);
      for (let i = 0; i < documents.length; i++) {
        const document = documents[i];
        await client.query(
          'INSERT INTO code_embeddings (project_id, owner_id, file_path, chunk_index, chunk_text, embedding) VALUES ($1,$2,$3,$4,$5,$6)',
          [projectId, ownerId, document.filePath, document.chunkIndex, document.text, JSON.stringify(vectors[i])]
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    res.json({ success: true, message: 'indexed', chunks: documents.length, files: filesWithText.length, filesSkippedBinary });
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

/**
 * Loads and ranks the repository chunks most relevant to `queryText`. Returns at most `topK`
 * chunks, optionally excluding the file currently being edited so its new content does not
 * compete with the surrounding codebase for context.
 */
async function retrieveScored(projectId, ownerId, queryText, topK = 5, excludeFilePath = null) {
  const qVec = await embedQuery(queryText);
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
  return scored
    .filter((t) => !excludeFilePath || t.file_path !== excludeFilePath)
    .slice(0, topK);
}

function formatContext(chunks) {
  return chunks.map((t, i) => `### Chunk ${i + 1} (${t.file_path})\n${t.chunk_text}`).join('\n\n');
}

async function queryRepo(req, res) {
  try {
    const { projectId, question, topK = 5, history } = req.body || {};
    const ownerId = req.user.userId;
    if (!projectId || !question) return res.status(400).json({ message: 'projectId and question required' });

    const top = await retrieveScored(projectId, ownerId, question, topK);
    const context = formatContext(top);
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

/**
 * Decides whether the latest message asks for a code change or is just a question/greeting.
 * A failed or unparseable classification fails closed (no edit) so a bad model response can
 * never silently modify a repository.
 */
async function detectChangeIntent(message, history) {
  try {
    const result = await chat([
      {
        role: 'system',
        content: `You classify the latest message from a user working inside a code repository. Decide whether they are asking you to modify, create, delete, fix, refactor, rename or otherwise change code in the repository, or whether they are only asking a question or chatting.

Reply with ONLY compact JSON and nothing else:
{"wantsChange": true}  // the user wants code changed
{"wantsChange": false} // questions, explanations, greetings, thanks, casual conversation, or anything that does not ask for a code change

Do not include markdown fences or commentary.`,
      },
      ...sanitizeHistory(history),
      { role: 'user', content: message },
    ]);

    const match = String(result).match(/\{[\s\S]*\}/);
    if (!match) return false;
    return JSON.parse(match[0]).wantsChange === true;
  } catch (err) {
    console.error('detectChangeIntent error', err);
    return false;
  }
}

/** Answers a question or casual message, using repository context when it is available. */
async function answerRepoQuestion({ projectId, ownerId, question, history, topK = 5 }) {
  let top = [];
  try {
    top = await retrieveScored(projectId, ownerId, question, topK);
  } catch (err) {
    // An index may not exist yet; casual conversation should still work without one.
    console.error('answerRepoQuestion retrieval failed', err);
  }

  const context = formatContext(top);
  const instructions = `You are a friendly, helpful coding assistant working inside a code repository. Answer the user's message directly. Use the provided repository context when it is relevant; if the context does not contain the answer, say so honestly instead of inventing details. For greetings, thanks, or casual messages, reply naturally and briefly. Respond in well-structured Markdown and use code blocks where helpful.

Repository context:
${context || '(no repository context is available yet)'}`;

  const messages = [
    { role: 'system', content: instructions },
    ...sanitizeHistory(history),
    { role: 'user', content: question },
  ];

  const answer = await chat(messages);
  return { answer, sources: top.map((t) => ({ file_path: t.file_path, score: t.score })) };
}

/** Produces the complete updated content for a single file. */
async function performEdit({ projectId, ownerId, filePath, fileContent, instruction, history, topK = 8 }) {
  let context = '';
  try {
    const top = await retrieveScored(projectId, ownerId, instruction, topK, filePath);
    if (top.length > 0) context = formatContext(top);
  } catch (e) {
    console.error('performEdit context retrieval failed', e);
  }

  const instructions = `You are an expert software engineer. Your task is to modify the provided file according to the user's instruction.

Rules:
- Return ONLY the complete updated file content. Do not include explanations, markdown code fences, diffs, or extra commentary.
- Preserve the coding style, indentation, imports, and structure of the original file unless the instruction explicitly requires changes.
- Use the relevant codebase context to make consistent changes with the rest of the project.
- Make minimal, correct changes that fulfill the instruction.

File to modify: ${filePath}

Relevant codebase context:
${context || '(no additional context available)'}

Current file content:
${fileContent}`;

  const messages = [
    { role: 'system', content: instructions },
    ...sanitizeHistory(history),
    { role: 'user', content: instruction },
  ];

  const answer = await chat(messages);
  let updated = typeof answer === 'string' ? answer : '';
  updated = updated.replace(/^```[a-zA-Z]*\n?/, '').replace(/\n?```$/, '');
  if (updated.trim() === fileContent.trim()) {
    updated = fileContent;
  }

  return { filePath, originalContent: fileContent, updatedContent: updated };
}

async function editRepoFile(req, res) {
  try {
    const { projectId, filePath, fileContent, instruction, history, topK = 8 } = req.body || {};
    const ownerId = req.user.userId;
    if (!projectId || !filePath || !instruction) {
      return res.status(400).json({ message: 'projectId, filePath and instruction required' });
    }
    if (typeof fileContent !== 'string') {
      return res.status(400).json({ message: 'fileContent is required' });
    }

    const result = await performEdit({ projectId, ownerId, filePath, fileContent, instruction, history, topK });
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('editRepoFile error', err);
    res.status(500).json({ message: 'edit failed', error: err.message });
  }
}

/**
 * One conversational endpoint for the repository chat. It decides whether the user wants code
 * changed: if not, it answers like a normal assistant; if so, it proposes an edit for the
 * selected file (or asks which file to edit when none is selected).
 */
async function chatRepo(req, res) {
  try {
    const { projectId, message, history, filePath, fileContent, topK = 5 } = req.body || {};
    const ownerId = req.user.userId;
    if (!projectId || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ message: 'projectId and message required' });
    }

    const wantsChange = await detectChangeIntent(message, history);

    if (!wantsChange) {
      const { answer, sources } = await answerRepoQuestion({ projectId, ownerId, question: message, history, topK });
      return res.json({ success: true, mode: 'chat', answer, sources });
    }

    if (!filePath || typeof fileContent !== 'string') {
      return res.json({
        success: true,
        mode: 'clarify',
        answer: "I can make that change. Select the file you want me to edit (or tell me its path) and I'll propose the edit.",
      });
    }

    const edit = await performEdit({ projectId, ownerId, filePath, fileContent, instruction: message, history, topK: 8 });
    return res.json({ success: true, mode: 'edit', ...edit });
  } catch (err) {
    console.error('chatRepo error', err);
    res.status(500).json({ message: 'chat failed', error: err.message });
  }
}

/**
 * Removes everything this service owns for the signed-in user: their Mongo repo documents and the
 * Postgres embedding rows. The identity comes from the verified access token, never the body, so a
 * caller can only ever purge their own data.
 *
 * `code_embeddings` and `commit_embeddings` have no foreign key to `users`, so the auth service's
 * cascade cannot reach them. `commit_embeddings` is keyed by the GitHub full name, so the user's
 * linked repos are resolved before those rows are removed.
 */
async function purgeUserData(req, res) {
  const ownerId = req.user.userId;

  try {
    const mongoResult = await RepoDesign.deleteMany({ ownerId });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const codeTable = await client.query("SELECT to_regclass('public.code_embeddings')::text AS regclass");
      if (codeTable.rows[0]?.regclass) {
        await client.query('DELETE FROM code_embeddings WHERE owner_id = $1', [ownerId]);
      }

      const commitTable = await client.query("SELECT to_regclass('public.commit_embeddings')::text AS regclass");
      const repoTable = await client.query("SELECT to_regclass('public.github_repos')::text AS regclass");
      const installationTable = await client.query("SELECT to_regclass('public.github_installations')::text AS regclass");

      if (commitTable.rows[0]?.regclass && repoTable.rows[0]?.regclass && installationTable.rows[0]?.regclass) {
        await client.query(
          `DELETE FROM commit_embeddings
            WHERE repo IN (
              SELECT r.full_name
                FROM github_repos r
                JOIN github_installations i ON r.installation_id = i.id
               WHERE i.user_id = $1
            )`,
          [ownerId],
        );
      }

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    return res.status(200).json({
      success: true,
      message: 'User data purged successfully',
      deletedRepos: mongoResult.deletedCount,
    });
  } catch (error) {
    console.error('purgeUserData error', error);
    return res.status(500).json({
      success: false,
      message: 'Could not purge user data',
    });
  }
}

module.exports = { indexRepo, queryRepo, editRepoFile, chatRepo, purgeUserData };
