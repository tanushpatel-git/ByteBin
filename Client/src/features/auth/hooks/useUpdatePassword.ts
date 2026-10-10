"use client";

import { useState } from "react";
import { useAppDispatch } from "@/lib/store/hooks";
import { updatePasswordThunk } from "@/lib/store/auth-slice";

export function useUpdatePassword() {
  const [pending, setPending] = useState(false);
  const dispatch = useAppDispatch();

  async function updatePassword(
    input: { currentPassword?: string; newPassword: string },
  ): Promise<{ success: true } | { success: false; message: string }> {
    if (pending) return { success: false, message: "Password is already being saved." };

    setPending(true);

    try {
      const result = await dispatch(updatePasswordThunk(input)).unwrap();
      return result.success ? { success: true } : { success: false, message: result.message };
    } finally {
      setPending(false);
    }
  }

  return { pending, updatePassword };
}
