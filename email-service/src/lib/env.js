function read(name, fallback = "") {
  return process.env[name] || fallback;
}

const config = {
  get port() {
    return read("PORT", "8012");
  },
  get internalApiKey() {
    return read("EMAIL_SERVICE_API_KEY");
  },
  get smtpHost() {
    return read("SMTP_HOST");
  },
  get smtpPort() {
    return Number(read("SMTP_PORT", "587"));
  },
  get smtpSecure() {
    return read("SMTP_SECURE", "false").toLowerCase() === "true";
  },
  get smtpUser() {
    return read("SMTP_USER");
  },
  get smtpPassword() {
    return read("SMTP_PASSWORD");
  },
  get emailFrom() {
    return read("EMAIL_FROM");
  },
  get appUrl() {
    return read("APP_URL", read("CLIENT_URL", "http://localhost:3000"));
  },
};

module.exports = { config };
