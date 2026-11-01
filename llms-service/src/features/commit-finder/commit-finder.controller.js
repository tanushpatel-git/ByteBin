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
