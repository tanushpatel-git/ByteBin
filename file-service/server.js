const dotenv = require('dotenv')
dotenv.config({quiet: true})
const app = require('./src/app')
const port = process.env.PORT || 8011
const host = process.env.HOST || "127.0.0.1"
const connectDb = require('./src/lib/mongoDb')

app.listen(port, host, async() => {
  try {
    await connectDb();
    console.log(`File service is running on ${host}:${port}`)
  } catch (error) {
    console.log(error)
  }
})
