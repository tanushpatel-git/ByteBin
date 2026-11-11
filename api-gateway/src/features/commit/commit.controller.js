const axios = require('axios');
const { authorizationHeader } = require('../../lib/authorization');
const { serviceUrl } = require('../../lib/service-url');

const LLMS_SERVICE_URL = serviceUrl(process.env.LLMS_SERVICE_URL, 'http://localhost:8009');
const INTERNAL_TIMEOUT_MS = 150 * 1000;

async function queryCommits(req, res) {
  try {
    const upstream = await axios.post(`${LLMS_SERVICE_URL}/api/commit/query`, req.body, {
      headers: authorizationHeader(req),
      validateStatus: () => true,
      timeout: INTERNAL_TIMEOUT_MS,
    });
    return res.status(upstream.status).json(upstream.data);
  } catch (error) {
    console.error('Commit finder proxy error:', error.response ? error.response.data : error.message);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

module.exports = { queryCommits };
