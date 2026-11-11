const express = require("express");
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./lib/swagger");
const emailRoutes = require("./features/email/email.route");
const { health } = require("./features/email/email.controller");
const { createMetrics } = require('../../monitoring/node/metrics')
const metrics = createMetrics('email-service')

const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use(express.urlencoded({ extended: false, limit: "32kb" }));
metrics.attach(app)

app.get("/health", health);
app.use("/api/email", emailRoutes);

app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: "ByteBin Email Service API Docs",
  }),
);

module.exports = app;
