const express = require("express");
const router = express.Router();

const { executePush } = require("./code-push.controller");
const validatePush = require("./code-push.middleware");
const { rateLimit } = require("../../lib/rate-limit");

router.post("/execute", rateLimit("push"), validatePush, executePush);

module.exports = router;
