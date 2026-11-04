const test = require('node:test');
const assert = require('node:assert/strict');

const {
  sanitizeCommit,
  bm25Rank,
  vectorRank,
  reciprocalRankFusion,
  commitEmbeddingText,
  resolveConfig,
} = require('../src/features/commit-finder/commit-search');
const {
  createMemoryStore,
  loadCommitVectors,
} = require('../src/features/commit-finder/commit-embedding-store');

function commit(overrides) {
  return sanitizeCommit({
    sha: 'a'.repeat(40),
    message: 'feat: add authentication',
    author: 'Test',
    date: '2026-01-01T00:00:00Z',
    url: 'https://example.test/commit',
    files: [],
    ...overrides,
  });
}

test('sanitizeCommit derives the description and keeps new retrieval fields', () => {
  const sanitized = sanitizeCommit({
    sha: 'b'.repeat(40),
    message: 'feat: add auth\n\nAdds sessions and refresh tokens.\n',
    diffSummary: 'src/auth.ts (+20/-2)',
    files: ['src/auth.ts'],
  });

  assert.equal(sanitized.shortSha, 'bbbbbbb');
  assert.equal(sanitized.description, 'Adds sessions and refresh tokens.');
  assert.equal(sanitized.diffSummary, 'src/auth.ts (+20/-2)');
  assert.deepEqual(sanitized.files, ['src/auth.ts']);
});

test('sanitizeCommit rejects a missing sha and bounds long fields', () => {
  assert.equal(sanitizeCommit({ message: 'no sha' }), null);
  const sanitized = sanitizeCommit({
    sha: 'c'.repeat(40),
    message: 'x'.repeat(5000),
    description: 'y'.repeat(5000),
    diffSummary: 'z'.repeat(5000),
    files: Array.from({ length: 80 }, (_, index) => `file-${index}.ts`),
  });
  assert.equal(sanitized.message.length, 2000);
  assert.equal(sanitized.description.length, 1000);
  assert.equal(sanitized.diffSummary.length, 1000);
  assert.equal(sanitized.files.length, 40);
});

test('bm25Rank puts an exact message match first and ignores stop words', () => {
  const commits = [
    commit({ sha: '1'.repeat(40), message: 'feat: add authentication flow' }),
    commit({ sha: '2'.repeat(40), message: 'docs: update readme' }),
    commit({ sha: '3'.repeat(40), message: 'chore: bump dependencies' }),
  ];

  const ranked = bm25Rank(commits, 'where did I implement authentication?');

  assert.equal(ranked[0].commit.sha, '1'.repeat(40));
  assert.ok(ranked[0].score > ranked[1].score);
});

test('bm25Rank uses changed files as a retrieval signal', () => {
  const commits = [
    commit({ sha: '4'.repeat(40), message: 'feat: wire sessions', files: ['src/auth/session.ts'] }),
    commit({ sha: '5'.repeat(40), message: 'feat: wire sessions', files: ['src/ui/button.tsx'] }),
  ];

  const ranked = bm25Rank(commits, 'auth session');

  assert.equal(ranked[0].commit.sha, '4'.repeat(40));
});

test('vectorRank orders by cosine similarity and keeps missing vectors last', () => {
  const commits = [
    commit({ sha: '6'.repeat(40) }),
    commit({ sha: '7'.repeat(40) }),
    commit({ sha: '8'.repeat(40) }),
  ];
  const vectors = new Map([
    ['6'.repeat(40), [1, 0]],
    ['7'.repeat(40), [0.5, 0.5]],
  ]);

  const ranked = vectorRank(commits, vectors, [1, 0]);

  assert.equal(ranked[0].commit.sha, '6'.repeat(40));
  assert.equal(ranked[1].commit.sha, '7'.repeat(40));
  assert.equal(ranked[2].commit.sha, '8'.repeat(40));
  assert.equal(ranked[2].score, -1);
});

test('reciprocalRankFusion rewards commits that rank well in both lists', () => {
  const shared = commit({ sha: '9'.repeat(40) });
  const lexicalOnly = commit({ sha: 'a'.repeat(40) });
  const vectorOnly = commit({ sha: 'b'.repeat(40) });

  const fused = reciprocalRankFusion(
    [
      [
        { commit: shared, score: 10 },
        { commit: lexicalOnly, score: 9 },
      ],
      [
        { commit: shared, score: 0.9 },
        { commit: vectorOnly, score: 0.8 },
      ],
    ],
    { k: 60, weights: [1, 1] },
  );

  assert.equal(fused[0].commit.sha, '9'.repeat(40));
});

test('commitEmbeddingText includes description, files and diff summary', () => {
  const text = commitEmbeddingText({
    shortSha: 'ccccccc',
    message: 'feat: add auth',
    description: 'Adds refresh tokens.',
    files: ['src/auth.ts'],
    diffSummary: 'src/auth.ts (+20/-2)',
  });

  assert.match(text, /Adds refresh tokens\./);
  assert.match(text, /src\/auth\.ts/);
  assert.match(text, /\+20\/-2/);
});

test('resolveConfig reads environment overrides and explicit options', () => {
  const previous = process.env.COMMIT_RETRIEVAL_LIMIT;
  const previousBatch = process.env.COMMIT_EMBED_BATCH_SIZE;
  process.env.COMMIT_RETRIEVAL_LIMIT = '9';
  process.env.COMMIT_EMBED_BATCH_SIZE = '8';
  try {
    assert.equal(resolveConfig().retrievalLimit, 9);
    assert.equal(resolveConfig({ retrievalLimit: 24 }).retrievalLimit, 24);
    assert.equal(resolveConfig().embedBatchSize, 8);
    assert.equal(resolveConfig({ embedBatchSize: 4 }).embedBatchSize, 4);
  } finally {
    if (previous === undefined) delete process.env.COMMIT_RETRIEVAL_LIMIT;
    else process.env.COMMIT_RETRIEVAL_LIMIT = previous;
    if (previousBatch === undefined) delete process.env.COMMIT_EMBED_BATCH_SIZE;
    else process.env.COMMIT_EMBED_BATCH_SIZE = previousBatch;
  }
});

test('loadCommitVectors embeds once then reuses the cached vectors', async () => {
  const store = createMemoryStore();
  const commits = [commit({ sha: 'd'.repeat(40) }), commit({ sha: 'e'.repeat(40) })];
  let calls = 0;
  const embedTexts = async (texts) => {
    calls += 1;
    return texts.map(() => [1, 0]);
  };

  const first = await loadCommitVectors('repo', commits, { store, embedTexts, model: 'test-model', batchSize: 1 });
  assert.equal(calls, 2);
  assert.equal(first.stats.embedded, 2);
  assert.equal(first.stats.hits, 0);

  const second = await loadCommitVectors('repo', commits, { store, embedTexts, model: 'test-model', batchSize: 1 });
  assert.equal(calls, 2);
  assert.equal(second.stats.embedded, 0);
  assert.equal(second.stats.hits, 2);
});

test('loadCommitVectors rejects empty provider vectors and does not cache them', async () => {
  const store = createMemoryStore();
  const commits = [commit({ sha: 'f'.repeat(40) })];

  await assert.rejects(
    () => loadCommitVectors('repo', commits, { store, embedTexts: async () => [[]], model: 'test-model' }),
    /usable vectors/,
  );

  const result = await loadCommitVectors('repo', commits, {
    store,
    embedTexts: async (texts) => texts.map(() => [1, 0]),
    model: 'test-model',
  });
  assert.equal(result.stats.embedded, 1);
  assert.equal(result.stats.hits, 0);
});

test('loadCommitVectors persists successful batches before a later failure', async () => {
  const store = createMemoryStore();
  const firstCommit = commit({ sha: '1'.repeat(40) });
  const secondCommit = commit({ sha: '2'.repeat(40) });
  let calls = 0;
  const embedTexts = async () => {
    calls += 1;
    if (calls === 2) throw new Error('429 Too Many Requests');
    return [[1, 0]];
  };

  await assert.rejects(
    () => loadCommitVectors('repo', [firstCommit, secondCommit], { store, embedTexts, model: 'test-model', batchSize: 1 }),
    /429/,
  );

  const cached = await store.getMany('repo', [firstCommit.sha], 'test-model');
  assert.ok(cached.has(firstCommit.sha));
});
