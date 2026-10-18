const express = require('express');
const authMiddleware = require('../../lib/auth.middleware');
const { indexRepo, queryRepo } = require('./rag.controller');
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
 *     responses:
 *       200:
 *         description: Answer
 */
router.post('/query', authMiddleware, queryValidation, queryRepo);

module.exports = router;
