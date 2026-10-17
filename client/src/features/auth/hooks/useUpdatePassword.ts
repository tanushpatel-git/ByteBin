"use client";

import { useCallback, useMemo } from "react";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  passwordUpdateReset,
  selectPasswordMessage,
  selectPasswordStatus,
  updatePasswordThunk,
} from "@/lib/store/auth-slice";

export type PasswordUpdateResult = { success: true } | { success: false; message: string };

/**
 * Reads the password-change status from the store rather than local state. The store outlives the
 * settings screen, so a request started before a route change is still reported as pending —
 * and its eventual outcome as changed — when the panel mounts again. `useMemo` keeps the derived
 * shape stable so consumers only re-render when the status actually moves.
 */
export function useUpdatePassword() {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectPasswordStatus);
  const message = useAppSelector(selectPasswordMessage);

  const updatePassword = useCallback(
    async (input: { currentPassword?: string; newPassword: string }): Promise<PasswordUpdateResult> => {
      if (status === "pending") return { success: false, message: "Password is already being saved." };

      const result = await dispatch(updatePasswordThunk(input)).unwrap();
      return result.success ? { success: true } : { success: false, message: result.message };
    },
    [dispatch, status],
  );

  const reset = useCallback(() => dispatch(passwordUpdateReset()), [dispatch]);

  return useMemo(
    () => ({
      status,
      pending: status === "pending",
      changed: status === "success",
      error: status === "error" ? message : null,
      updatePassword,
      reset,
    }),
    [status, message, updatePassword, reset],
  );
}
