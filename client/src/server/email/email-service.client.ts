import "server-only";

import { serverEnv } from "@/lib/env";

export type WelcomeEmailInput = {
  userId: string;
  to: string;
  name: string;
};

export type SendEmailResult = {
  sent: boolean;
  id?: string;
  skipped?: boolean;
  reason?: string;
};

type EmailServiceResponse = {
  success?: boolean;
  id?: string;
  message?: string;
  code?: string;
};

const EMAIL_SERVICE_TIMEOUT_MS = 5_000;

export function isEmailConfigured() {
  return Boolean(serverEnv.EMAIL_SERVICE_API_KEY);
}

/**
 * Calls the standalone email-service. Sign-up treats this as best-effort: a missing shared key is
 * a soft skip, while transport/provider failures are thrown for the caller to log.
 */
export async function sendWelcomeEmail(input: WelcomeEmailInput): Promise<SendEmailResult> {
  const apiKey = serverEnv.EMAIL_SERVICE_API_KEY;
  if (!apiKey) {
    console.warn("[email] EMAIL_SERVICE_API_KEY is not set; skipping welcome email");
    return { sent: false, skipped: true, reason: "EMAIL_SERVICE_API_KEY is not configured" };
  }

  const configuredUrl = serverEnv.EMAIL_SERVICE_URL;
  const baseUrl = (/^[a-z][a-z\d+.-]*:\/\//i.test(configuredUrl) ? configuredUrl : `http://${configuredUrl}`).replace(/\/+$/, "");
  const response = await fetch(`${baseUrl}/api/email/welcome`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-internal-api-key": apiKey,
    },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(EMAIL_SERVICE_TIMEOUT_MS),
  });

  const payload = (await response.json().catch(() => null)) as EmailServiceResponse | null;

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || `Email service returned ${response.status}`);
  }

  return { sent: true, id: payload.id };
}
