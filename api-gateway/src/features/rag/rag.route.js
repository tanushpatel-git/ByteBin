const express = require('express');
const router = express.Router();
const { indexRepo, queryRepo, editRepoFile, chatRepo } = require('./rag.controller');
const { rateLimit } = require('../../lib/rate-limit');

router.post('/index', rateLimit('push'), indexRepo);
router.post('/query', rateLimit('push'), queryRepo);
router.post('/edit', rateLimit('push'), editRepoFile);
router.post('/chat', rateLimit('push'), chatRepo);

module.exports = router;
