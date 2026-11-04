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
  get resendApiKey() {
    return read("RESEND_API_KEY");
  },
  get emailFrom() {
    return read("EMAIL_FROM", "ByteBin <onboarding@resend.dev>");
  },
  get appUrl() {
    return read("APP_URL", read("CLIENT_URL", "http://localhost:3000"));
  },
};

module.exports = { config };
