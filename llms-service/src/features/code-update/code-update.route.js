const express = require('express');
const router = express.Router();
const { executeUpdate } = require('./code-update.controller');
const { validateUpdate } = require('./code-update.middleware');
const authMiddleware = require('../../lib/auth.middleware');

/**
 * @openapi
 * /api/update/execute:
 *   put:
 *     tags: [Code]
 *     summary: Update code in a repo
 *     description: Updates files, cwd, commitMessage, or prDescription on a repo (or sub file). If files are provided and no commitMessage/prDescription is supplied, they are generated via LLM. The repo owner is taken from the verified access token.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - mainFileName
 *             properties:
 *               userId:
 *                 type: string
 *                 description: Legacy fallback owner id (Postgres UUID). Ignored when a valid access token is presented.
 *                 example: 550e8400-e29b-41d4-a716-446655440000
 *               id:
 *                 type: string
 *                 description: Legacy fallback owner id (alternative to userId). Ignored when a valid access token is presented.
 *               mainFileName:
 *                 type: string
 *                 description: Name of the main repo/file
 *                 example: Array
 *               subFileName:
 *                 type: string
 *                 description: Name of the sub file to update (optional)
 *                 example: Sliding Window
 *               files:
 *                 type: object
 *                 additionalProperties:
 *                   type: string
 *                 description: Map of relative file path to file content
 *               cwd:
 *                 type: string
 *                 description: Working directory
 *                 example: /repos/Bytebin/Array
 *               commitMessage:
 *                 type: string
 *                 description: Commit message (generated via LLM if omitted and files provided)
 *                 example: "fix: update configurations"
 *               prDescription:
 *                 type: string
 *                 description: PR description (generated via LLM if omitted and files provided)
 *     responses:
 *       200:
 *         description: Code updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 update:
 *                   type: object
 *                   properties:
 *                     commitMessage:
 *                       type: string
 *                       nullable: true
 *                     prDescription:
 *                       type: string
 *                       nullable: true
 *                     fileCount:
 *                       type: integer
 *       400:
 *         description: Validation failed (missing user id, mainFileName, files, or nothing to update)
 *       401:
 *         description: Not authenticated, or invalid/expired access token
 *       404:
 *         description: Repo or sub file not found
 *       500:
 *         description: Internal Server Error
 */
router.put('/execute', authMiddleware, validateUpdate, executeUpdate);

module.exports = router;