const express = require("express");
const router = express.Router();
const { requireInternalApiKey } = require("../../../../shared/auth/internal-api-key");

const {
    createRepo,
    getRepoByProjectId,
    getRepoByCommits,
    getAllRepos,
    deleteRepo,
} = require("./repo.controller");

// Repo endpoints are called by authenticated Next.js API routes, never by the browser directly.
router.use(requireInternalApiKey);

router.post("/createRepo", createRepo);
router.get("/getRepoByProjectId/:projectId", getRepoByProjectId);
router.put("/getRepoByCommits/:userId", getRepoByCommits);
router.get("/getAllRepos/:userId", getAllRepos);
router.post("/deleteRepo", deleteRepo);

module.exports = router;
