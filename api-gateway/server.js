require('dotenv').config({ quiet: true })
const express = require("express")
const app = require("./src/app")

if (require.main === module) {
    const PORT = process.env.PORT || 8008
    app.listen(PORT, () => console.log(`Server is running on port ${PORT}`))
}

module.exports = app
