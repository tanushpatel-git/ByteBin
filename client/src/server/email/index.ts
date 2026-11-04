import "server-only";

export { isEmailConfigured, sendWelcomeEmail, type SendEmailResult, type WelcomeEmailInput } from "./email-service.client";
export { queueWelcomeEmail } from "./queue-welcome";
