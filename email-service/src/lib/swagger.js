const swaggerJSDoc = require("swagger-jsdoc");

const swaggerDefinition = {
  openapi: "3.0.0",
  info: {
    title: "ByteBin Email Service API",
    version: "1.0.0",
    description:
      "Internal transactional email service for ByteBin. The Next.js server calls this service with a shared internal API key after account creation.",
  },
  servers: [
    {
      url: `http://localhost:${process.env.PORT || 8012}`,
      description: "Email service server",
    },
  ],
  tags: [
    {
      name: "Email",
      description: "Transactional email operations",
    },
  ],
  components: {
    securitySchemes: {
      internalApiKey: {
        type: "apiKey",
        in: "header",
        name: "x-internal-api-key",
      },
    },
  },
};

const options = {
  swaggerDefinition,
  apis: ["./src/features/email/*.route.js"],
};

module.exports = swaggerJSDoc(options);
