function validateIndex(req, res, next) {
  const { projectId } = req.body || {};
  if (!projectId || typeof projectId !== 'string') {
    return res.status(400).json({ message: 'projectId required' });
  }
  next();
}

function validateQuery(req, res, next) {
  const { projectId, question, history } = req.body || {};
  if (!projectId || typeof projectId !== 'string') {
    return res.status(400).json({ message: 'projectId required' });
  }
  if (!question || typeof question !== 'string') {
    return res.status(400).json({ message: 'question required' });
  }
  if (history !== undefined && history !== null && !Array.isArray(history)) {
    return res.status(400).json({ message: 'history must be an array of messages' });
  }
  next();
}

module.exports = { validateIndex, queryValidation: validateQuery, indexValidation: validateIndex };