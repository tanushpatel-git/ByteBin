const express = require('express');
const router = express.Router();
const { executePush } = require('./code-push.controller');
const { validatePush } = require('./code-push.middleware');

/**
 * @openapi
 * /api/push/execute:
 *   post:
 *     tags: [Code]
 *     summary: Push code to a repo
 *     description: Pushes a full set of files to a repo (or sub file) and generates a commit message and PR description via LLM. Replaces the stored files for the repo/sub file.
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
 *                 description: MongoDB ObjectId of the repo owner (alternative to id)
 *                 example: 507f1f77bcf86cd799439011
 *               id:
 *                 type: string
 *                 description: MongoDB ObjectId of the repo owner (alternative to userId)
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
 *                 example: /repos/Bytebin/project-alpha
 *               mainFileName:
 *                 type: string
 *                 description: Name of the main repo/file
 *                 example: project-alpha
 *               subFileName:
 *                 type: string
 *                 description: Name of the sub file to push to (optional)
 *                 example: src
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
 *       404:
 *         description: Repo or sub file not found
 *       500:
 *         description: Internal Server Error
 */
router.post("/execute", validatePush, executePush);

module.exports = router;