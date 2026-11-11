const express = require('express')
const cors = require('cors')
const swaggerUi = require('swagger-ui-express')
const swaggerSpec = require('./lib/swagger')
const codePush = require('./features/code-push/code-push.route')
const codeUpdate = require('./features/code-update/code-update.route')
const ragRoutes = require('./features/rag/rag.route')
const commitRoutes = require('./features/commit/commit.route')
const repoRoutes = require('./features/repo/repo.routes')
// The legacy blog/comment service has been retired; its routes are intentionally not mounted.
const app = express()
const cookieParser = require('cookie-parser')
const { createMetrics } = require('../../monitoring/node/metrics')
const metrics = createMetrics('api-gateway')

// A code push replaces a repo's whole file set, which is far larger than Express's 100kb default.
// Without this the gateway rejects large pushes with a 413 before they ever reach llms-service.
const JSON_BODY_LIMIT = process.env.JSON_BODY_LIMIT || '10mb'

app.use(cookieParser());

// Cors setup 
app.use(cors({
    origin: process.env.LOCAL_FRONTEND_URL || "http://localhost:3000",
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
}))

// Trust only an explicitly configured proxy chain. Forwarded IP headers from clients are ignored otherwise.
const trustedProxyHops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS || "0", 10);
app.set("trust proxy", Number.isInteger(trustedProxyHops) && trustedProxyHops > 0 ? trustedProxyHops : false);


// json middleware
app.use(express.json({ limit: JSON_BODY_LIMIT }))
app.use(express.urlencoded({ extended: true, limit: JSON_BODY_LIMIT }))
metrics.attach(app)

// routers
app.use('/api/push', codePush);
app.use('/api/update', codeUpdate);
app.use('/api/rag', ragRoutes);
app.use('/api/commit', commitRoutes);
app.use('/api/repo', repoRoutes);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'ByteBin API Gateway Docs'
}));

module.exports = app
