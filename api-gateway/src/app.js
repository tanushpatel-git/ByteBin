const express = require('express')
const cors = require('cors')
const swaggerUi = require('swagger-ui-express')
const swaggerSpec = require('./lib/swagger')
const codePush = require('./features/code-push/code-push.route')
const codeUpdate = require('./features/code-update/code-update.route')
const ragRoutes = require('./features/rag/rag.route')
const commitRoutes = require('./features/commit/commit.route')
const repoRoutes = require('./features/repo/repo.routes')
const blogRoutes = require("./features/blog/blog.routes");
const commentRoutes = require("./features/comments/comment.routes");
const app = express()
const cookieParser = require('cookie-parser')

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


// json middleware
app.use(express.json({ limit: JSON_BODY_LIMIT }))
app.use(express.urlencoded({ extended: true, limit: JSON_BODY_LIMIT }))

// routers
app.use('/api/push', codePush);
app.use('/api/update', codeUpdate);
app.use('/api/rag', ragRoutes);
app.use('/api/commit', commitRoutes);
app.use('/api/repo', repoRoutes);
app.use("/api/blogs", blogRoutes);
app.use("/api/comments", commentRoutes);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'ByteBin API Gateway Docs'
}));

module.exports = app