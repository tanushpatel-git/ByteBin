const test = require("node:test");
const assert = require("node:assert/strict");
const { requireInternalKey, validateWelcome } = require("./email.middleware");

function makeRequest({ headers = {}, body = {} } = {}) {
  const normalizedHeaders = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));
  return {
    headers: normalizedHeaders,
    body,
    get(name) {
      return normalizedHeaders[name.toLowerCase()];
    },
  };
}

function makeResponse() {
  let statusCode = 200;
  let payload;

  return {
    get statusCode() {
      return statusCode;
    },
    get payload() {
      return payload;
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      payload = body;
      return this;
    },
  };
}

function run(middleware, options) {
  const req = makeRequest(options);
  const res = makeResponse();
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  return { req, res, nextCalled };
}

function withEnv(name, value, fn) {
  const previous = process.env[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;

  try {
    return fn();
  } finally {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  }
}

test("requireInternalKey rejects requests when the service has no shared key configured", () => {
  withEnv("EMAIL_SERVICE_API_KEY", undefined, () => {
    const { res, nextCalled } = run(requireInternalKey, { headers: { "x-internal-api-key": "secret" } });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 503);
    assert.equal(res.payload.code, "email_service_not_configured");
  });
});

test("requireInternalKey rejects a missing or wrong key", () => {
  withEnv("EMAIL_SERVICE_API_KEY", "expected-secret", () => {
    const missing = run(requireInternalKey);
    const wrong = run(requireInternalKey, { headers: { "x-internal-api-key": "wrong" } });

    assert.equal(missing.res.statusCode, 401);
    assert.equal(wrong.res.statusCode, 401);
  });
});

test("requireInternalKey accepts the configured key", () => {
  withEnv("EMAIL_SERVICE_API_KEY", "expected-secret", () => {
    const { nextCalled, res } = run(requireInternalKey, { headers: { "x-internal-api-key": "expected-secret" } });

    assert.equal(nextCalled, true);
    assert.equal(res.payload, undefined);
  });
});

test("validateWelcome requires userId and a valid email", () => {
  assert.equal(run(validateWelcome, { body: { to: "ada@example.com" } }).res.statusCode, 400);
  assert.equal(run(validateWelcome, { body: { userId: "user_1", to: "not-an-email" } }).res.statusCode, 400);
  assert.equal(run(validateWelcome, { body: { userId: "user_1", to: "ada@example.com", name: "x".repeat(121) } }).res.statusCode, 400);
});

test("validateWelcome normalizes the request body", () => {
  const { req, nextCalled } = run(validateWelcome, {
    body: { userId: "  user_1  ", to: "  ADA@Example.COM  ", name: "  Ada Lovelace  " },
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(req.body, { userId: "user_1", to: "ada@example.com", name: "Ada Lovelace" });
});

test("validateWelcome accepts a missing name", () => {
  const { req, nextCalled } = run(validateWelcome, { body: { userId: "user_1", to: "ada@example.com" } });

  assert.equal(nextCalled, true);
  assert.equal(req.body.name, "");
});
