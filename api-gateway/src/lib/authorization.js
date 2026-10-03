/**
 * Forward the caller's short-lived access token to a downstream service.
 *
 * This used to read `req.cookies.token`, which meant a cookie was laundered into an
 * `Authorization: Bearer` header. Now that the cookie holds a long-lived, rotatable refresh token,
 * reading it here would hand every service a credential worth stealing — so the browser sends the
 * access token as a bearer header and the gateway only ever relays that.
 */
function authorizationHeader(req) {
    const header = req.headers.authorization;

    if (typeof header !== "string" || !header.startsWith("Bearer ")) {
        return {};
    }

    return { Authorization: header };
}

module.exports = { authorizationHeader };