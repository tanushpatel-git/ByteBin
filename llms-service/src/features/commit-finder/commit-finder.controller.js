const { embedTexts, embedQuery, chat } = require('../rag/rag.llm');

const MAX_MESSAGE_CHARS = 2000;
const MAX_FILES = 40;
const MAX_EMBED_CANDIDATES = 80;
const RETRIEVAL_LIMIT = 16;
const EMBEDDING_BATCH_SIZE = 32;

const STOP_WORDS = new Set([
  'where', 'when', 'what', 'which', 'who', 'why', 'how', 'did', 'does', 'do', 'i', 'me', 'my',
  'we', 'our', 'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or', 'is', 'was',
  'were', 'be', 'been', 'this', 'that', 'these', 'those', 'it', 'its', 'implement', 'implemented',
  'implementation', 'code', 'coded', 'add', 'added', 'make', 'made', 'change', 'changed', 'commit',
  'commits', 'please', 'find', 'show', 'tell', 'can', 'you', 'with', 'from', 'into', 'about',
]);

function sanitizeCommit(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const sha = typeof raw.sha === 'string' ? raw.sha.trim().slice(0, 64) : '';
  if (!sha) return null;

  const message = String(raw.message ?? raw.commitMessage ?? '').slice(0, MAX_MESSAGE_CHARS);
  const files = Array.isArray(raw.files)
    ? raw.files.filter((file) => typeof file === 'string' && file.trim()).map((file) => file.trim().slice(0, 300)).slice(0, MAX_FILES)
    : [];

  return {
    sha,
    shortSha: (typeof raw.shortSha === 'string' && raw.shortSha) || sha.slice(0, 7),
    message,
    author: String(raw.author ?? raw.authorName ?? 'Unknown').slice(0, 200),
    date: String(raw.date ?? '').slice(0, 80),
    url: String(raw.url ?? '').slice(0, 500),
    files,
  };
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9_#.-]+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

function lexicalScore(commit, tokens) {
  if (tokens.length === 0) return 0;
  const haystack = `${commit.message} ${commit.author} ${commit.files.join(' ')}`.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (haystack.includes(token)) score += 1;
    if (commit.message.toLowerCase().includes(token)) score += 1;
  }
  return score;
}

function commitText(commit) {
  return [
    `Commit #${commit.shortSha}`,
    `Date: ${commit.date || 'unknown'}`,
    `Author: ${commit.author}`,
    `Message: ${commit.message || '(no message)'}`,
    `Files changed: ${commit.files.length > 0 ? commit.files.join(', ') : 'not provided'}`,
    `Link: ${commit.url || 'not provided'}`,
  ].join('\n');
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

function dedupeCommits(commits) {
  const seen = new Set();
  const result = [];
  for (const commit of commits) {
    if (seen.has(commit.sha)) continue;
    seen.add(commit.sha);
    result.push(commit);
  }
  return result;
}

/**
 * Retrieval step. GitHub owns the commit history; this narrows it to the commits most likely to
 * answer the question before the generation step. Lexical scoring picks a candidate pool cheaply,
 * embeddings then re-rank that pool semantically. If embeddings are unavailable (missing key or a
 * provider error) the lexical ordering is still a useful answer rather than a failed request.
 */
async function retrieveCommits(question, commits) {
  const tokens = tokenize(question);
  const lexical = commits
    .map((commit) => ({ commit, score: lexicalScore(commit, tokens) }))
    .sort((a, b) => b.score - a.score);

  const candidates = dedupeCommits([
    ...lexical.slice(0, MAX_EMBED_CANDIDATES).map((entry) => entry.commit),
    ...commits.slice(0, 20),
  ]);

  try {
    const vectors = [];
    for (let i = 0; i < candidates.length; i += EMBEDDING_BATCH_SIZE) {
      vectors.push(...await embedTexts(candidates.slice(i, i + EMBEDDING_BATCH_SIZE).map(commitText)));
    }
    if (vectors.length === candidates.length) {
      const queryVector = await embedQuery(question);
      return candidates
        .map((commit, index) => ({ commit, score: cosine(queryVector, vectors[index]) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, RETRIEVAL_LIMIT)
        .map((entry) => entry.commit);
    }
  } catch (error) {
    console.error('commit retrieval embeddings failed; using lexical ranking', error);
  }

  return dedupeCommits([
    ...lexical.slice(0, RETRIEVAL_LIMIT).map((entry) => entry.commit),
    ...commits.slice(0, 5),
  ]).slice(0, RETRIEVAL_LIMIT);
}

function buildContext(commits) {
  return commits
    .map((commit, index) => `### Commit ${index + 1}\n${commitText(commit)}`)
    .join('\n\n');
}

async function queryCommits(req, res) {
  try {
    const { repo, question, commits: rawCommits } = req.body || {};
    const commits = dedupeCommits(rawCommits.map(sanitizeCommit).filter(Boolean));

    if (commits.length === 0) {
      return res.status(400).json({ success: false, message: 'no valid commits provided' });
    }

    const retrieved = await retrieveCommits(question, commits);
    const context = buildContext(retrieved);

    const instructions = `You are ByteBin's Git Commit Finder. A user connected a GitHub repository and asked where or how something was implemented. A retrieval step has selected the commit-history entries below that are most relevant to the question.

Answer using ONLY the commits in the retrieved history. Never invent a commit, commit hash, date, author, file name, or link.

For each relevant commit, use this Markdown structure:

### Commit #<short sha> — <date>
- **Author:** <author>
- **Message:** <commit message first line>
- **Files:** <files changed, or "not available">
- **Why this matches:** <one or two sentences explaining how it relates to the question>
- **Link:** <commit url>

Rules:
- Put the most relevant commit first.
- Use the short SHA exactly as given.
- Keep the commit number in the heading as #<short sha>.
- If several commits form the implementation together, list all of them.
- If none of the retrieved commits are relevant, say so plainly and suggest a more specific search phrase.
- Do not include a summary of every commit; only the relevant ones.
- Respond in clean Markdown.

Repository: ${repo}`;

    const userMessage = `Question: ${question}\n\nRetrieved commit history:\n${context}`;
    const answer = await chat([
      { role: 'system', content: instructions },
      { role: 'user', content: userMessage },
    ]);

    res.json({
      success: true,
      answer,
      commits: retrieved,
      scanned: commits.length,
    });
  } catch (err) {
    console.error('queryCommits error', err);
    res.status(500).json({ success: false, message: 'commit query failed', error: err.message });
  }
}

module.exports = { queryCommits };
