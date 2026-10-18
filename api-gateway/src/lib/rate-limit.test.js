const test = require('node:test')
const assert = require('node:assert/strict')

const { consume, rateLimitKey, resetMemoryBuckets } = require('./token-bucket')
const { bearerHash, clientIp, rateLimit } = require('./rate-limit')

function fakeReq(overrides = {}) {
  return { headers: {}, socket: { remoteAddress: '8.8.8.8' }, ...overrides }
}

function fakeRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    set(name, value) {
      this.headers[name] = value
      return this
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
  }
}

function run(middleware, req) {
  const res = fakeRes()
  let nextCalled = false
  middleware(req, res, () => {
    nextCalled = true
  })
  return { res, nextCalled }
}

test('consume: allows a burst up to capacity, then blocks with a retry delay', () => {
  const capacity = 3
  let state = null

  for (let i = 0; i < capacity; i++) {
    const decision = consume(state, capacity, 60_000, 1, 1000 + i)
    assert.equal(decision.allowed, true)
    state = decision.state
  }

  const blocked = consume(state, capacity, 60_000, 1, 1003)
  assert.equal(blocked.allowed, false)
  assert.ok(blocked.retryAfterMs > 0)
})

test('consume: refills continuously over the window', () => {
  const first = consume(null, 1, 1000, 1, 0)
  assert.equal(first.allowed, true)

  assert.equal(consume(first.state, 1, 1000, 1, 100).allowed, false)
  assert.equal(consume(first.state, 1, 1000, 1, 1000).allowed, true)
})

test('rateLimitKey namespaces by scope and dimension', () => {
  assert.equal(rateLimitKey('push', 'ip', '1.2.3.4'), 'ratelimit:push:ip:1.2.3.4')
})

test('clientIp takes the first x-forwarded-for hop and falls back to the socket', () => {
  assert.equal(clientIp({ headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' }, socket: {} }), '1.2.3.4')
  assert.equal(clientIp({ headers: {}, socket: { remoteAddress: '9.9.9.9' } }), '9.9.9.9')
})

test('bearerHash is undefined without a bearer token', () => {
  assert.equal(bearerHash({ headers: {} }), undefined)
  assert.equal(typeof bearerHash({ headers: { authorization: 'Bearer abc' } }), 'string')
})

test('rateLimit blocks with a 429 + Retry-After once the token bucket is spent', () => {
  resetMemoryBuckets()
  delete process.env.RATE_LIMIT_DISABLED
  process.env.RATE_LIMIT_PUSH_IP = '10'
  process.env.RATE_LIMIT_PUSH_TOKEN = '2'

  const middleware = rateLimit('push')
  const req = fakeReq({ headers: { authorization: 'Bearer abc' } })

  const first = run(middleware, req)
  assert.equal(first.nextCalled, true)

  const second = run(middleware, req)
  assert.equal(second.nextCalled, true)

  const third = run(middleware, req)
  assert.equal(third.nextCalled, false)
  assert.equal(third.res.statusCode, 429)
  assert.equal(third.res.body.code, 'rate_limited')
  assert.ok(Number(third.res.headers['Retry-After']) >= 1)
})

test('rateLimit allows requests under budget', () => {
  resetMemoryBuckets()
  delete process.env.RATE_LIMIT_DISABLED
  delete process.env.RATE_LIMIT_PUSH_IP
  delete process.env.RATE_LIMIT_PUSH_TOKEN

  const { res, nextCalled } = run(rateLimit('push'), fakeReq())

  assert.equal(nextCalled, true)
  assert.equal(res.statusCode, 200)
})

test('rateLimit is a no-op when RATE_LIMIT_DISABLED is set', () => {
  resetMemoryBuckets()
  process.env.RATE_LIMIT_DISABLED = 'true'
  process.env.RATE_LIMIT_PUSH_IP = '1'
  process.env.RATE_LIMIT_PUSH_TOKEN = '1'

  const middleware = rateLimit('push')
  assert.equal(run(middleware, fakeReq()).nextCalled, true)
  assert.equal(run(middleware, fakeReq()).nextCalled, true)

  delete process.env.RATE_LIMIT_DISABLED
})
