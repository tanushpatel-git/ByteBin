const express = require("express");
const router = express.Router();
const { requireInternalKey, validateWelcome } = require("./email.middleware");
const { sendWelcome } = require("./email.controller");

/**
 * @openapi
 * /api/email/welcome:
 *   post:
 *     summary: Queue the ByteBin welcome email
 *     description: >-
 *       Internal endpoint called by the Next.js server after a new account is created. The request
 *       is authenticated with a shared service key, not a user access token.
 *     tags: [Email]
 *     security:
 *       - internalApiKey: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, to]
 *             properties:
 *               userId:
 *                 type: string
 *                 description: Account id; used as the Resend idempotency key.
 *               to:
 *                 type: string
 *                 format: email
 *               name:
 *                 type: string
 *                 description: Display name used in the greeting.
 *     responses:
 *       202:
 *         description: The email provider accepted the message.
 *       400:
 *         description: Invalid request body.
 *       401:
 *         description: Missing or invalid internal API key.
 *       503:
 *         description: Email provider is not configured.
 */
router.post("/welcome", requireInternalKey, validateWelcome, sendWelcome);

module.exports = router;
