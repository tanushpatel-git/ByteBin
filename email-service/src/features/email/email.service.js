const nodemailer = require("nodemailer");
const { config } = require("../../lib/env");
const { welcomeEmail } = require("./templates/welcome");

let cachedTransport = null;

function emailError(message, code, status) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

function smtpTransport() {
  const { smtpHost, smtpPort, smtpSecure, smtpUser, smtpPassword } = config;
  if (!smtpHost || !smtpUser || !smtpPassword || !config.emailFrom) return null;
  const key = [smtpHost, smtpPort, smtpSecure, smtpUser, smtpPassword].join("|");
  if (!cachedTransport || cachedTransport.key !== key) {
    cachedTransport = {
      key,
      client: nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPassword },
      }),
    };
  }
  return cachedTransport.client;
}

function isConfigured() {
  return Boolean(config.smtpHost && config.smtpUser && config.smtpPassword && config.emailFrom);
}

async function sendWelcomeEmail({ userId, to, name }) {
  const transport = smtpTransport();
  if (!transport) {
    throw emailError("SMTP settings are not configured.", "email_not_configured", 503);
  }

  const content = welcomeEmail({ name, appUrl: config.appUrl });

  try {
    const result = await transport.sendMail({
      from: config.emailFrom,
      to,
      subject: content.subject,
      html: content.html,
      text: content.text,
      messageId: `<welcome-${userId}@bytebin>`,
    });
    return { id: result.messageId };
  } catch (error) {
    if (error.status) throw error;
    throw emailError("We couldn't reach the SMTP server.", "email_provider_unavailable", 502);
  }
}

module.exports = { isConfigured, sendWelcomeEmail };
