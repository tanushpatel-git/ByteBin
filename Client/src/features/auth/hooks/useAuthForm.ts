"use client";

import { useCallback, useState } from "react";
import { apiFetch } from "@/lib/http/api-client";
import type { AuthMode, AuthFormValues, SessionUser } from "../types";
import { AuthErrors, AuthField, validateAuthField, validateAuthForm } from "../lib/validation";

const EMPTY_VALUES: AuthFormValues = { name: "", email: "", password: "", role: "guest" };

export function useAuthForm(mode: AuthMode) {
  const isRegister = mode === "register";
  const [values, setValues] = useState<AuthFormValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<AuthErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState("");

  const validateField = useCallback(
    (field: AuthField, nextValue?: string) => {
      const message = validateAuthField(field, { ...values, [field]: nextValue ?? values[field] }, isRegister);

      setErrors((current) => {
        if (!message && !current[field]) return current;
        const next = { ...current };
        if (message) next[field] = message;
        else delete next[field];
        return next;
      });

      return message;
    },
    [isRegister, values],
  );

  const setValue = useCallback(
    (field: keyof AuthFormValues, value: string) => {
      setValues((current) => ({ ...current, [field]: value }));
      if (submitted) validateField(field, value);
    },
    [submitted, validateField],
  );

  const handleBlur = useCallback(
    (field: AuthField) => {
      if (submitted) validateField(field);
    },
    [submitted, validateField],
  );

  const validate = useCallback(() => {
    const nextErrors = validateAuthForm(values, isRegister);
    setErrors(nextErrors);
    return nextErrors;
  }, [isRegister, values]);

  const submit = useCallback(async () => {
    setSubmitted(true);
    setFormError("");

    if (Object.keys(validate()).length > 0) {
      setFormError("Please fix the highlighted fields to continue.");
      return { success: false } as const;
    }

    setPending(true);

    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { name: values.name.trim(), email: values.email.trim(), password: values.password, role: values.role }
        : { email: values.email.trim(), password: values.password };

      const result = await apiFetch<{ user: SessionUser }>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!result.success) {
        setFormError(result.message);
        return { success: false } as const;
      }

      return { success: true, user: result.user } as const;
    } catch {
      setFormError("Something went wrong. Please try again.");
      return { success: false } as const;
    } finally {
      setPending(false);
    }
  }, [isRegister, validate, values]);

  return {
    isRegister,
    values,
    errors,
    formError,
    pending,
    submitted,
    setValue,
    handleBlur,
    validate,
    submit,
  };
}
