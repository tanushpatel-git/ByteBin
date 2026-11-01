const dns = require("dns");
const mongoose = require("mongoose");
const connectDb = async () => {
    try {
        const url = process.env.MONGODB_URI;
        if (!url) {
            throw new Error("Please provide MongoDB URI");
        }
        dns.setServers(["8.8.8.8", "1.1.1.1"]);
        await mongoose.connect(url);
        console.log("connectmongodb")
    }
    catch (error) {
        console.log(error)
        throw error;
    }
}
module.exports = connectDb; 