const express = require('express')
const router = express.Router()
const { requireInternalApiKey } = require('../../../../../shared/auth/internal-api-key')
const { deleteRepo } = require('./repoDelete.controller')
const { validateDeleteRepo } = require('./repoDelete.middleware')

router.use(requireInternalApiKey)

/**
 * @openapi
 * /api/repo/deleteRepo:
 *   post:
 *     tags: [Repo Management]
 *     summary: Delete a repo or a sub file of a repo
 *     description: Deletes an entire repo by userId and mainFileName. If subFileName is provided, only that sub file is removed; the main repo is left intact unless it has no code and no subs left.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - mainFileName
 *             properties:
 *               userId:
 *                 type: string
 *                 description: UUID of the repo owner (Postgres users.id)
 *                 example: 507f1f77-bcf8-46cd-8799-4390111e9d3a
 *               mainFileName:
 *                 type: string
 *                 description: Name of the main repo/file
 *                 example: project-alpha
 *               subFileName:
 *                 type: string
 *                 description: Name of the sub file to delete (optional)
 *                 example: src
 *     responses:
 *       200:
 *         description: Repo or sub file deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Repo 'project-alpha' deleted successfully
 *       400:
 *         description: Validation failed (missing fields or invalid userId)
 *       404:
 *         description: Repo or sub file not found
 *       500:
 *         description: Internal Server Error
 */
router.post("/deleteRepo", validateDeleteRepo, deleteRepo)

module.exports = router
