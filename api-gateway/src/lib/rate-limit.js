/**
 * Rate limiting for the gateway's paid endpoints (push/update), which fan out to the LLM providers.
 *
 * This is the single ingress for both the CLI and the web editor, so one guard here protects the cost
 * surface no matter which client calls in. Like the client's auth limiter it uses a token bucket,
 * keyed on two dimensions: the caller's IP and a short hash of the bearer token. The token dimension
 * stops one credential from hammering the endpoint across many addresses; IP is the fallback when no
 * token is present (the gateway does not verify tokens — llms-service does — so the hash is only a
 * budget key, never an identity).
 *
 * Capacities are tunable per scope via env; the 60s window is fixed because it encodes intent.
 */

const { createHash } = require('node:crypto')
const { consumeInMemory, rateLimitKey } = require('./token-bucket')

const WINDOW_MS = 60_000

/** Per-scope default capacities (requests per WINDOW_MS). Env `RATE_LIMIT_<SCOPE>_<DIMENSION>` overrides. */
const DEFAULTS = {
  push: { ip: 30, token: 20 },
  update: { ip: 60, token: 30 },
}

function readPositiveInt(name, fallback) {
  const value = Number.parseInt(process.env[name] ?? '', 10)
  return Number.isFinite(value) && value > 0 ? value : fallback
}

/** Best-effort client address: the first `x-forwarded-for` hop, else the socket peer. */
function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }

  return req.socket?.remoteAddress || 'unknown'
}

/** A short hash of the bearer token, used only as a budget key (never an identity check). */
function bearerHash(req) {
  const header = req.headers.authorization
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return undefined
  return createHash('sha256').update(header).digest('hex').slice(0, 16)
}

/**
 * Express middleware factory. Screens both dimensions before the body is parsed or forwarded and
 * returns the first 429, mirroring the client limiter's body/`Retry-After` shape.
 */
function rateLimit(scope) {
  const defaults = DEFAULTS[scope] ?? { ip: 60, token: 30 }
  const prefix = `RATE_LIMIT_${scope.toUpperCase()}`

  return (req, res, next) => {
    if (process.env.RATE_LIMIT_DISABLED === 'true') return next()

    const checks = [
      { dimension: 'ip', value: clientIp(req), capacity: readPositiveInt(`${prefix}_IP`, defaults.ip) },
      { dimension: 'token', value: bearerHash(req), capacity: readPositiveInt(`${prefix}_TOKEN`, defaults.token) },
    ]

    for (const { dimension, value, capacity } of checks) {
      if (!value) continue

      const decision = consumeInMemory(rateLimitKey(scope, dimension, value), capacity, WINDOW_MS)
      if (!decision.allowed) {
        const retryAfterSec = Math.max(1, Math.ceil(decision.retryAfterMs / 1000))
        res.set('Retry-After', String(retryAfterSec))
        return res.status(429).json({
          success: false,
          message: 'Too many requests. Please try again later.',
          code: 'rate_limited',
        })
      }
    }

    return next()
  }
}

module.exports = { rateLimit, clientIp, bearerHash }
