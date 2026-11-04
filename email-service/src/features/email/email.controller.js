const { config } = require("../../lib/env");
const { sendWelcomeEmail } = require("./email.service");

function health(req, res) {
  return res.json({
    success: true,
    service: "email-service",
    provider: "resend",
    emailConfigured: Boolean(config.resendApiKey),
    authConfigured: Boolean(config.internalApiKey),
  });
}

async function sendWelcome(req, res) {
  try {
    const result = await sendWelcomeEmail(req.body);
    return res.status(202).json({
      success: true,
      message: "Welcome email accepted.",
      id: result.id,
    });
  } catch (error) {
    console.error("[email-service] welcome email failed:", error.message);
    const status = Number.isInteger(error.status) ? error.status : 500;
    return res.status(status).json({
      success: false,
      code: error.code || "email_failed",
      message: status >= 500 ? "We couldn't send the welcome email." : error.message,
    });
  }
}

module.exports = { health, sendWelcome };
