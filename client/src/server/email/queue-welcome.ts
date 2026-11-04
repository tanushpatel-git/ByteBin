import "server-only";

import { after } from "next/server";
import { sendWelcomeEmail, type WelcomeEmailInput } from "./email-service.client";

/**
 * Schedules the welcome email after the response is sent. Email is deliberately best-effort:
 * a provider outage must never turn a successful sign-up into an error.
 */
export function queueWelcomeEmail(input: WelcomeEmailInput) {
  try {
    after(async () => {
      try {
        await sendWelcomeEmail(input);
      } catch (error) {
        console.error("[email] welcome email failed", error);
      }
    });
  } catch (error) {
    console.error("[email] could not schedule welcome email", error);
  }
}
