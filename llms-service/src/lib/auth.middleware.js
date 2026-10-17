const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET;

const ACCESS_TOKEN_TYPE = "access";

/**
 * Verifies the short-lived access token minted by the Next.js auth routes. Two notes:
 *
 * 1. Tokens are accepted only when `type === "access"`, so a credential minted for any other
 *    purpose cannot be used to reach a data service even if it shares the signing secret.
 * 2. Sessions are not consulted here. Access tokens are deliberately stateless — every check is a
 *    signature plus an expiry — so revoking a session takes effect the moment its 15 minutes are
 *    up. Anything needing immediate revocation has to go through the auth service.
 */
const authMiddleware = (req, res, next) => {
    try {
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Not authenticated"
            });
        }

        const token = authorization.split(" ")[1];
        const decoded = jwt.verify(token, JWT_SECRET);

        if (decoded.type !== ACCESS_TOKEN_TYPE || !decoded.userId) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token"
            });
        }

        req.user = {
            userId: decoded.userId,
            role: decoded.role
        };

        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
};

module.exports = authMiddleware;
