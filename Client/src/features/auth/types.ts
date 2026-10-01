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

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};
