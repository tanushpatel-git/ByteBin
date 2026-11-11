/** Accept either a normal URL (local development) or Render's private `host:port` value. */
function serviceUrl(value, fallback) {
    const target = value || fallback;
    const withProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(target) ? target : `http://${target}`;
    return withProtocol.replace(/\/+$/, "");
}

module.exports = { serviceUrl };
