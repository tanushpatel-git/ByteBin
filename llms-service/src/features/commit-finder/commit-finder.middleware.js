const MAX_QUESTION_CHARS = 4000;
const MAX_COMMITS = 500;

function validateCommitQuery(req, res, next) {
  const { repo, question, commits } = req.body || {};

  if (!repo || typeof repo !== 'string') {
    return res.status(400).json({ success: false, message: 'repo required' });
  }
  if (!question || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ success: false, message: 'question required' });
  }
  if (question.length > MAX_QUESTION_CHARS) {
    return res.status(400).json({ success: false, message: 'question is too long' });
  }
  if (!Array.isArray(commits) || commits.length === 0) {
    return res.status(400).json({ success: false, message: 'commits required' });
  }
  if (commits.length > MAX_COMMITS) {
    return res.status(400).json({ success: false, message: `too many commits (max ${MAX_COMMITS})` });
  }

  next();
}

module.exports = { validateCommitQuery };
