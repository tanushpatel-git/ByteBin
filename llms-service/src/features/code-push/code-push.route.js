const express = require('express');
const router = express.Router();
const { executePush } = require('./code-push.controller');
const { validatePush } = require('./code-push.middleware');
const authMiddleware = require('../../lib/auth.middleware');

/**
 * @openapi
 * /api/push/execute:
 *   post:
 *     tags: [Code]
 *     summary: Push code to a repo
 *     description: Pushes a full set of files to a repo (or sub file) and generates a commit message and PR description via LLM. Replaces the stored files for the repo/sub file. The repo owner is taken from the verified access token.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - files
 *             properties:
 *               userId:
 *                 type: string
 *                 description: Legacy fallback owner id (Postgres UUID). Ignored when a valid access token is presented.
 *                 example: 550e8400-e29b-41d4-a716-446655440000
 *               id:
 *                 type: string
 *                 description: Legacy fallback owner id (alternative to userId). Ignored when a valid access token is presented.
 *               files:
 *                 type: object
 *                 additionalProperties:
 *                   type: string
 *                 description: Map of relative file path to file content
 *                 example:
 *                   src/index.js: console.log('hi')
 *                   package.json: "{}"
 *               cwd:
 *                 type: string
 *                 description: Working directory (used to derive mainFileName when not provided)
 *                 example: /repos/Bytebin/Array
 *               mainFileName:
 *                 type: string
 *                 description: Name of the main repo/file
 *                 example: Array
 *               subFileName:
 *                 type: string
 *                 description: Name of the sub file to push to (optional)
 *                 example: Sliding Window
 *     responses:
 *       201:
 *         description: Code pushed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 push:
 *                   type: object
 *                   properties:
 *                     commitMessage:
 *                       type: string
 *                     prDescription:
 *                       type: string
 *                     fileCount:
 *                       type: integer
 *       400:
 *         description: Validation failed (missing/invalid user id or files)
 *       401:
 *         description: Not authenticated, or invalid/expired access token
 *       404:
 *         description: Repo or sub file not found
 *       500:
 *         description: Internal Server Error
 */
router.post("/execute", authMiddleware, validatePush, executePush);

module.exports = router;