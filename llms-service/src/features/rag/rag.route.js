const express = require('express');
const authMiddleware = require('../../lib/auth.middleware');
const { indexRepo, queryRepo, editRepoFile, chatRepo, purgeUserData } = require('./rag.controller');
const { indexValidation, queryValidation } = require('./rag.middleware');

const router = express.Router();

/**
 * @openapi
 * /api/rag/index:
 *   post:
 *     summary: Index a repo codebase into vector store
 *     tags: [RAG]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [projectId]
 *             properties:
 *               projectId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Indexed
 */
router.post("/index", authMiddleware, indexValidation, indexRepo);

/**
 * @openapi
 * /api/rag/query:
 *   post:
 *     summary: Ask a question about a repo codebase
 *     tags: [RAG]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [projectId, question]
 *             properties:
 *               projectId:
 *                 type: string
 *               question:
 *                 type: string
 *               history:
 *                 type: array
 *                 description: Prior turns of the conversation (newest kept), so answers follow the thread.
 *                 items:
 *                   type: object
 *                   properties:
 *                     role:
 *                       type: string
 *                       enum: [user, assistant]
 *                     content:
 *                       type: string
 *     responses:
 *       200:
 *         description: Answer
 */
router.post('/query', authMiddleware, queryValidation, queryRepo);
router.post('/edit', authMiddleware, editRepoFile);

/**
 * @openapi
 * /api/rag/chat:
 *   post:
 *     summary: Chat inside a repo — answers questions, or proposes an edit when a change is requested
 *     tags: [RAG]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [projectId, message]
 *             properties:
 *               projectId:
 *                 type: string
 *               message:
 *                 type: string
 *               history:
 *                 type: array
 *               filePath:
 *                 type: string
 *                 description: Currently selected file; required for an edit.
 *               fileContent:
 *                 type: string
 *                 description: Current content of the selected file; required for an edit.
 *     responses:
 *       200:
 *         description: 'Returns mode chat with an answer, mode clarify with an answer, or mode edit with updatedContent.'
 */
router.post('/chat', authMiddleware, chatRepo);

/**
 * @openapi
 * /api/rag/purge:
 *   post:
 *     summary: Delete every repo and embedding owned by the authenticated user
 *     tags: [RAG]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Mongo repos and Postgres embeddings for the caller were removed
 */

// The identity is taken from the access token, so this only ever deletes the caller's own data.
router.post('/purge', authMiddleware, purgeUserData);

module.exports = router;
