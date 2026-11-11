const swaggerJSDoc = require("swagger-jsdoc")

const swaggerDefinition = {
    openapi: "3.0.0",
    info: {
        title: "ByteBin API Gateway",
        version: "1.0.0",
        description: "Common entry point (API Gateway) for ByteBin code and repo services."
    },
    servers: [
        {
            url: "http://localhost:8008",
            description: "API Gateway (common entry point)"
        }
    ],
    tags: [
        {
            name: "Code",
            description: "Code push and update operations (proxied to llms-service)"
        },
        {
            name: "Repo Management",
            description: "Repo management operations (proxied to file-service)"
        }
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT"
            }
        }
    }
}

const options = {
    swaggerDefinition,
    apis: ["./src/features/swagger/swagger.docs.js"]
}

const swaggerSpec = swaggerJSDoc(options)

// The legacy blog/comment service is retired. Hide its old source annotations from published docs.
for (const path of ["/api/blogs", "/api/blogs/{id}", "/api/comments/{blogId}", "/api/comments/{commentId}"]) {
    delete swaggerSpec.paths[path]
}

module.exports = swaggerSpec
