const express = require('express');
const router = express.Router();
const { indexRepo, queryRepo } = require('./rag.controller');
const { rateLimit } = require('../../lib/rate-limit');

router.post('/index', rateLimit('push'), indexRepo);
router.post('/query', rateLimit('push'), queryRepo);

module.exports = router;
