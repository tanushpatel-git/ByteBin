require("dotenv").config({ quiet: true });
const { config } = require("./src/lib/env");

const app = require("./src/app");

const port = config.port;
if (require.main === module) {
  app.listen(port, () => console.log(`Email service is running on port ${port}`));
}

module.exports = app;
