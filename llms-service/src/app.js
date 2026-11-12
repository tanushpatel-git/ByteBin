const express = require('express')
const mongoose = require('mongoose')
const cors = require('cors')
const swaggerUi = require('swagger-ui-express')
const swaggerSpec = require('./lib/swagger')
const codePush = require('./features/code-push/code-push.route')
const codeUpdate = require('./features/code-update/code-update.route')
const rag = require('./features/rag/rag.route')
const commitFinder = require('./features/commit-finder/commit-finder.route')
const { createMetrics } = require('./lib/metrics')
const connectDb = require('./lib/mongoDb')
const { initSchema } = require('./lib/postgres')
const metrics = createMetrics('llms-service')
metrics.setGauge('bytebin_postgres_database_ready', 'Whether the LLM service PostgreSQL schema initialization succeeded.', 0)
const mongoReady = () => metrics.setGauge('bytebin_mongodb_connection_ready', 'Whether the MongoDB connection is established.', mongoose.connection.readyState === 1 ? 1 : 0)
mongoReady()
mongoose.connection.on('connected', mongoReady)
mongoose.connection.on('disconnected', mongoReady)
// A code push replaces a repo's whole file set, which is far larger than Express's 100kb default.
const JSON_BODY_LIMIT = process.env.JSON_BODY_LIMIT || '10mb'
const app = express()
app.locals.metrics = metrics
// Cors setup 
app.use(cors({
    origin: process.env.LOCAL_FRONTEND_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
}))


// json middleware
app.use(express.json({ limit: JSON_BODY_LIMIT }))
app.use(express.urlencoded({ extended: true, limit: JSON_BODY_LIMIT }))
app.use(async (_req, _res, next) => {
    try {
        await Promise.all([connectDb(), initSchema()])
        app.locals.metrics.setGauge('bytebin_postgres_database_ready', 'Whether the LLM service PostgreSQL schema is ready.', 1)
        next()
    } catch (error) {
        next(error)
    }
})
metrics.attach(app)

// routers
app.use('/api/push', codePush);
app.use('/api/update', codeUpdate);
app.use('/api/rag', rag);
app.use('/api/commit', commitFinder);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'ByteBin LLMs Service API Docs'
}))

module.exports = app
