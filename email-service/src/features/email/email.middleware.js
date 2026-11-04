const { timingSafeEqual } = require("node:crypto");
const { config } = require("../../lib/env");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_USER_ID_LENGTH = 128;
const MAX_EMAIL_LENGTH = 254;
const MAX_NAME_LENGTH = 120;

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function requireInternalKey(req, res, next) {
  const expected = config.internalApiKey;

  if (!expected) {
    return res.status(503).json({
      success: false,
      code: "email_service_not_configured",
      message: "Email service is not configured.",
    });
  }

  const provided = req.get("x-internal-api-key") || "";
  if (!safeEqual(provided, expected)) {
    return res.status(401).json({
      success: false,
      code: "unauthorized",
      message: "Unauthorized.",
    });
  }

  return next();
}

function validateWelcome(req, res, next) {
  const { userId, to, name } = req.body || {};

  if (typeof userId !== "string" || !userId.trim() || userId.length > MAX_USER_ID_LENGTH) {
    return res.status(400).json({ success: false, code: "invalid_user_id", message: "A valid userId is required." });
  }

  if (typeof to !== "string" || to.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(to.trim())) {
    return res.status(400).json({ success: false, code: "invalid_email", message: "A valid email address is required." });
  }

  if (name !== undefined && (typeof name !== "string" || name.length > MAX_NAME_LENGTH)) {
    return res.status(400).json({ success: false, code: "invalid_name", message: "Name must be at most 120 characters." });
  }

  req.body = {
    userId: userId.trim(),
    to: to.trim().toLowerCase(),
    name: typeof name === "string" ? name.trim() : "",
  };

  return next();
}

module.exports = { requireInternalKey, validateWelcome };
