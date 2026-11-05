"use client";

import { useCallback, useState } from "react";
import { useAppDispatch } from "@/lib/store/hooks";
import { signInThunk, signUpThunk } from "@/lib/store/auth-slice";
import type { AuthMode, AuthFormValues } from "../types";
import { AuthErrors, AuthField, validateAuthField, validateAuthForm } from "../lib/validation";

const EMPTY_VALUES: AuthFormValues = { name: "", email: "", password: "", role: "student" };

export function useAuthForm(mode: AuthMode) {
  const isRegister = mode === "register";
  const dispatch = useAppDispatch();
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
      const result = isRegister
        ? await dispatch(
            signUpThunk({ name: values.name, email: values.email, password: values.password, role: values.role }),
          ).unwrap()
        : await dispatch(signInThunk({ email: values.email, password: values.password })).unwrap();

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
  }, [dispatch, isRegister, validate, values]);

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
