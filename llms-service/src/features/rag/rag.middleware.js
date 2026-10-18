function validateIndex(req, res, next) {
  const { projectId } = req.body || {};
  if (!projectId || typeof projectId !== 'string') {
    return res.status(400).json({ message: 'projectId required' });
  }
  next();
}

function validateQuery(req, res, next) {
  const { projectId, question } = req.body || {};
  if (!projectId || typeof projectId !== 'string') {
    return res.status(400).json({ message: 'projectId required' });
  }
  if (!question || typeof question !== 'string') {
    return res.status(400).json({ message: 'question required' });
  }
  next();
}

module.exports = { validateIndex, queryValidation: validateQuery, indexValidation: validateIndex };