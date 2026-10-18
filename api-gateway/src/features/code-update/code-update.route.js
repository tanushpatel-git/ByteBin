const express = require("express");
const router = express.Router();

const { executeUpdate } = require("./code-update.controller");
const validateUpdate = require("./code-update.middleware");
const { rateLimit } = require("../../lib/rate-limit");

router.put("/execute", rateLimit("update"), validateUpdate, executeUpdate);

module.exports = router;
