const validatePush = (req, res, next) => {
  const { userId, id, files } = req.body;

  // Identity comes from the verified access token set by authMiddleware. The body userId/id is
  // only a fallback for callers that predate token auth.
  const ownerId = req.user?.userId || userId || id;

  if (!ownerId) {
    return res.status(400).json({ message: "User id is required" });
  }

  if (!files || Object.keys(files).length === 0) {
    return res.status(400).json({ message: "No files provided" });
  }

  for (const [path, content] of Object.entries(files)) {
    if (typeof content !== 'string') {
      return res.status(400).json({ message: `Invalid content for file: ${path}` });
    }
  }

  next();
};

module.exports = { validatePush };
