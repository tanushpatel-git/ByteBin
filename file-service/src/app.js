const express = require('express')
const mongoose = require('mongoose')
const app = express()
const cors = require('cors')
const swaggerUi = require('swagger-ui-express')
const swaggerSpec = require('./lib/swagger')
const repoCreateRoute = require('./features/repo_management/repoCreate/repoCreate.route')
const repoDeleteRoute = require('./features/repo_management/repoDelete/repoDelete.route')
const repoGetRoute = require('./features/repo_management/repoGet/repoGet.route')
const { createMetrics } = require('./lib/metrics')
const metrics = createMetrics('file-service')
const connectDb = require('./lib/mongoDb')
const mongoReady = () => metrics.setGauge('bytebin_mongodb_connection_ready', 'Whether the MongoDB connection is established.', mongoose.connection.readyState === 1 ? 1 : 0)
mongoReady()
mongoose.connection.on('connected', mongoReady)
mongoose.connection.on('disconnected', mongoReady)

app.use(cors({
    origin: process.env.API_GATEWAY_URL,
    credentials: true,
}))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(async (_req, _res, next) => {
    try {
        await connectDb()
        next()
    } catch (error) {
        next(error)
    }
})
metrics.attach(app)
app.use(express.static('public'))
app.use(express.static('uploads'))

app.use('/api/repo', repoCreateRoute)
app.use('/api/repo', repoDeleteRoute)
app.use('/api/repo', repoGetRoute)

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'ByteBin File Service API Docs'
}))

module.exports = app
