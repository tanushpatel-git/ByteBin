const test = require("node:test");
const assert = require("node:assert/strict");
const { isConfigured, sendWelcomeEmail } = require("./email.service");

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

test("isConfigured reflects the Resend key", () => {
  withEnv("RESEND_API_KEY", undefined, () => assert.equal(isConfigured(), false));
  withEnv("RESEND_API_KEY", "re_test", () => assert.equal(isConfigured(), true));
});

test("sendWelcomeEmail fails loudly when Resend is not configured", async () => {
  const previous = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;

  try {
    await assert.rejects(
      () => sendWelcomeEmail({ userId: "user_1", to: "ada@example.com", name: "Ada" }),
      (error) => error.status === 503 && error.code === "email_not_configured",
    );
  } finally {
    if (previous === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous;
  }
});
