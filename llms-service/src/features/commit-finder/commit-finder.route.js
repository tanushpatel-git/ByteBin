const express = require('express');
const authMiddleware = require('../../lib/auth.middleware');
const { queryCommits } = require('./commit-finder.controller');
const { validateCommitQuery } = require('./commit-finder.middleware');

const router = express.Router();

/**
 * @openapi
 * /api/commit/query:
 *   post:
 *     summary: Find the commits that implemented a feature
 *     description: >-
 *       Receives the commit history already fetched from GitHub by the Next.js layer,
 *       retrieves the most relevant commits, and asks the Groq chat model (via
 *       LangChain) to explain which commits implemented what the user asked about.
 *     tags: [Commit Finder]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [repo, question, commits]
 *             properties:
 *               repo:
 *                 type: string
 *                 description: Repository full name, e.g. owner/name
 *               question:
 *                 type: string
 *               commits:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     sha:
 *                       type: string
 *                     shortSha:
 *                       type: string
 *                     message:
 *                       type: string
 *                     author:
 *                       type: string
 *                     date:
 *                       type: string
 *                     url:
 *                       type: string
 *                     files:
 *                       type: array
 *                       items:
 *                         type: string
 *     responses:
 *       200:
 *         description: Answer plus the commits used as context
 */
router.post('/query', authMiddleware, validateCommitQuery, queryCommits);

module.exports = router;
