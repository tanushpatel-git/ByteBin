const dns = require("dns")
const mongoose = require("mongoose")

let connectionPromise

const connectDb = async () => {
    if (mongoose.connection.readyState === 1) return mongoose.connection
    if (connectionPromise) return connectionPromise

    connectionPromise = (async () => {
        if (!process.env.MONGODB_URI) throw new Error("Please provide MongoDB URI")
        dns.setServers(["8.8.8.8", "1.1.1.1"])
        return mongoose.connect(process.env.MONGODB_URI)
    })()

    try {
        const connection = await connectionPromise
        console.log("Database connected successfully")
        return connection
    } catch (error) {
        console.log("Error connecting to database")
        connectionPromise = null
        throw error
    }
}

module.exports = connectDb
