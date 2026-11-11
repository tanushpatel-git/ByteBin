const { timingSafeEqual } = require("node:crypto");

const HEADER_NAME = "x-internal-api-key";

function requireInternalApiKey(req, res, next) {
  const expected = process.env.REPO_SERVICE_API_KEY;
  const supplied = req.get(HEADER_NAME);
  if (!expected) return res.status(503).json({ success: false, message: "Repo service authentication is not configured" });
  if (typeof supplied !== "string") return res.status(401).json({ success: false, message: "Unauthorized" });

  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  if (expectedBytes.length !== suppliedBytes.length || !timingSafeEqual(expectedBytes, suppliedBytes)) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  return next();
}

function internalApiHeaders() {
  const key = process.env.REPO_SERVICE_API_KEY;
  if (!key) throw new Error("REPO_SERVICE_API_KEY is not configured");
  return { [HEADER_NAME]: key };
}

module.exports = { requireInternalApiKey, internalApiHeaders };
