import type { AuthRole } from "./lib/validation";

export type { AuthRole };

export type AuthMode = "login" | "register";

export type SocialProviderKey = "google" | "github";

export type AuthFormValues = {
  name: string;
  email: string;
  password: string;
  role: AuthRole;
};

/**
 * Mirrors `SessionUser` on the server. Held in the auth slice for rendering only — the backend
 * re-checks the access token on every request, so a tampered `role` here buys nothing.
 */
export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  navyCode: string;
  merchantCode: string;
  avatarUrl: string;
  /** False when the account was created through Google/GitHub only and has no password yet. */
  hasPassword: boolean;
};
