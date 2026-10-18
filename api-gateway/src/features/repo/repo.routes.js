const express = require("express");
const router = express.Router();

const {
    createRepo,
    getRepoByProjectId,
    getRepoByCommits,
    getAllRepos,
    deleteRepo,
} = require("./repo.controller");

router.post("/createRepo", createRepo);
router.get("/getRepoByProjectId/:projectId", getRepoByProjectId);
router.put("/getRepoByCommits/:userId", getRepoByCommits);
router.get("/getAllRepos/:userId", getAllRepos);
router.post("/deleteRepo", deleteRepo);

module.exports = router;