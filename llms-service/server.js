// Load env before requiring app: modules such as src/lib/auth.middleware.js read
// process.env.JWT_SECRET at require time, so a late config() would leave it undefined.
require('dotenv').config({ quiet: true })
const app = require("./src/app")
const connectDb = require("./src/lib/mongoDb")
const { initSchema } = require("./src/lib/postgres")

connectDb().catch((e) => console.error('mongo init failed', e))
initSchema().catch((e) => console.error('postgres init failed', e))
const PORT = process.env.PORT || 8009

const server = app.listen(PORT, () => {
    console.log(`LLMs service is running on port ${PORT}`)
})