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

test("isConfigured requires complete SMTP settings", () => {
  for (const key of ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_FROM"]) {
    withEnv(key, undefined, () => assert.equal(isConfigured(), false));
  }
  withEnv("SMTP_HOST", "smtp.example.com", () =>
    withEnv("SMTP_USER", "sender@example.com", () =>
      withEnv("SMTP_PASSWORD", "secret", () =>
        withEnv("EMAIL_FROM", "sender@example.com", () => assert.equal(isConfigured(), true)),
      ),
    ),
  );
});

test("sendWelcomeEmail fails loudly when SMTP is not configured", async () => {
  const previous = Object.fromEntries(["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_FROM"].map((key) => [key, process.env[key]]));
  for (const key of Object.keys(previous)) delete process.env[key];

  try {
    await assert.rejects(
      () => sendWelcomeEmail({ userId: "user_1", to: "ada@example.com", name: "Ada" }),
      (error) => error.status === 503 && error.code === "email_not_configured",
    );
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
