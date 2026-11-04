const { Resend } = require("resend");
const { config } = require("../../lib/env");
const { welcomeEmail } = require("./templates/welcome");

let cachedClient = null;

function emailError(message, code, status) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

function resendClient() {
  const apiKey = config.resendApiKey;
  if (!apiKey) return null;

  if (!cachedClient || cachedClient.apiKey !== apiKey) {
    cachedClient = { apiKey, client: new Resend(apiKey) };
  }

  return cachedClient.client;
}

function isConfigured() {
  return Boolean(config.resendApiKey);
}

async function sendWelcomeEmail({ userId, to, name }) {
  const client = resendClient();
  if (!client) {
    throw emailError("RESEND_API_KEY is not configured.", "email_not_configured", 503);
  }

  const content = welcomeEmail({ name, appUrl: config.appUrl });

  try {
    const { data, error } = await client.emails.send(
      {
        from: config.emailFrom,
        to,
        subject: content.subject,
        html: content.html,
        text: content.text,
      },
      { idempotencyKey: `welcome-${userId}` },
    );

    if (error) {
      throw emailError(`Resend rejected the email (${error.name}): ${error.message}`, "email_provider_error", 502);
    }

    return { id: data.id };
  } catch (error) {
    if (error.status) throw error;
    throw emailError("We couldn't reach the email provider.", "email_provider_unavailable", 502);
  }
}

module.exports = { isConfigured, sendWelcomeEmail };
