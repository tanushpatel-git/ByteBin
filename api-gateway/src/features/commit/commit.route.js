const express = require('express');
const router = express.Router();
const { queryCommits } = require('./commit.controller');
const { rateLimit } = require('../../lib/rate-limit');

router.post('/query', rateLimit('push'), queryCommits);

module.exports = router;
