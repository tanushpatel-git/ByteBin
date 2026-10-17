export const AUTH_PATTERNS = {
  name: /^[A-Za-z][A-Za-z\s'.-]{1,47}$/,
  email: /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/,
  password: /^(?=.*[A-Za-z])(?=.*\d)[^\s]{8,64}$/,
} as const;

export const AUTH_ROLES = ["guest", "student", "developer"] as const;

export type AuthRole = (typeof AUTH_ROLES)[number];
export type AuthField = "name" | "email" | "password" | "role";
export type AuthErrors = Partial<Record<AuthField, string>>;

type AuthValues = {
  name: string;
  email: string;
  password: string;
  role: string;
};

export function validateAuthField(field: AuthField, values: AuthValues, isRegister: boolean): string {
  const raw = values[field].trim();
  const value = field === "password" ? values.password : raw;

  if (field === "name" && isRegister) {
    if (!raw) return "Please enter your name.";
    if (raw.length < 2) return "Name must be at least 2 characters.";
    if (!AUTH_PATTERNS.name.test(raw)) return "Use letters, spaces, apostrophes, dots or hyphens only.";
    return "";
  }

  if (field === "email") {
    if (!raw) return "Please enter your email address.";
    if (raw.length > 254) return "Email address is too long.";
    if (!AUTH_PATTERNS.email.test(raw)) return "Enter a valid email like you@example.com.";
    return "";
  }

  if (field === "password") {
    if (!value) return "Please enter your password.";
    if (isRegister) {
      if (value.length < 8) return "Password must be at least 8 characters.";
      if (value.length > 64) return "Password must be 64 characters or fewer.";
      if (/\s/.test(value)) return "Password cannot contain spaces.";
      if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return "Include at least one letter and one number.";
    } else if (value.length < 8) {
      return "Password must be at least 8 characters.";
    }
    return "";
  }

  if (field === "role" && isRegister) {
    if (!AUTH_ROLES.includes(values.role as AuthRole)) return "Select the option that fits you best.";
    return "";
  }

  return "";
}

export function validateAuthForm(values: AuthValues, isRegister: boolean): AuthErrors {
  const fields: AuthField[] = isRegister ? ["name", "email", "password", "role"] : ["email", "password"];

  return fields.reduce<AuthErrors>((errors, field) => {
    const message = validateAuthField(field, values, isRegister);
    if (message) errors[field] = message;
    return errors;
  }, {});
}
