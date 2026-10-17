import { SocialProviderKey } from "../types";

/** Copy shown when the auth pages are opened with an `?error=` query from a redirect. */
export const PAGE_ERRORS: Record<string, string> = {
  cancelled: "Sign-in was cancelled. Nothing was changed.",
  state_mismatch: "That sign-in request expired or looked tampered with. Please try again.",
  not_configured: "That sign-in method isn’t set up on this environment yet.",
  server_error: "We couldn’t complete the sign-in. Please try again.",
};

export const SOCIAL_PROVIDERS: { key: SocialProviderKey; label: string }[] = [
  { key: "google", label: "Google" },
  { key: "github", label: "GitHub" },
];

/** Firebase auth error codes translated into copy a person can act on. */
export const SOCIAL_ERRORS: Record<string, string> = {
  firebase_not_configured: "Google and GitHub sign-in need Firebase to be set up on this environment.",
  "auth/popup-closed-by-user": "Sign-in was cancelled. Nothing was changed.",
  "auth/popup-blocked": "Your browser blocked the sign-in window. Allow popups and try again.",
  "auth/cancelled-popup-request": "Another sign-in window is already open.",
  "auth/account-exists-with-different-credential": "That email is already registered with a different sign-in method.",
  "auth/operation-not-allowed": "That provider is disabled in Firebase console settings.",
  "auth/unauthorized-domain": "This domain isn’t authorised in Firebase yet.",
  "auth/network-request-failed": "Network error while reaching the sign-in provider.",
};
