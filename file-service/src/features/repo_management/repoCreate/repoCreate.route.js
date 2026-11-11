const express = require('express')
const router = express.Router()
const { requireInternalApiKey } = require('../../../../../shared/auth/internal-api-key')
const { createRepo } = require('./repoCreate.controller')
const { validateCreateRepo } = require('./repoCreate.middleware')

router.use(requireInternalApiKey)

/**
 * @openapi
 * /api/repo/createRepo:
 *   post:
 *     tags: [Repo Management]
 *     summary: Create a repo or add a sub file to an existing repo
 *     description: Creates a new repo for the user. Pass subFileName to add a sub file to an existing repo; otherwise a new main repo is created.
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
 *               projectId:
 *                 type: string
 *                 description: Postgres projects.id minted for this repo. Stored on the Mongo document so both stores can be joined on it.
 *                 example: 3f2504e0-4f89-11d3-9a0c-0305e82c3301
 *               mainFileName:
 *                 type: string
 *                 description: Name of the main repo/file
 *                 example: project-alpha
 *               main_description:
 *                 type: string
 *                 description: Description for the main repo
 *                 example: Main project repository
 *               subFileName:
 *                 type: string
 *                 description: Name of the sub file to add (optional)
 *                 example: src
 *               sub_description:
 *                 type: string
 *                 description: Description for the sub file
 *                 example: Source code files
 *     responses:
 *       201:
 *         description: Repo created successfully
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
 *                   example: Repo created successfully
 *                 url:
 *                   type: string
 *                   example: Bytebin/project-alpha
 *       400:
 *         description: Validation failed (missing fields or invalid userId)
 *       409:
 *         description: Conflict - main file or sub file already exists
 *       500:
 *         description: Internal Server Error
 */
router.post("/createRepo", validateCreateRepo, createRepo)

module.exports = router
