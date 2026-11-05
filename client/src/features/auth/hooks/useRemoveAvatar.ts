"use client";

import { useState } from "react";
import { useAppDispatch } from "@/lib/store/hooks";
import { removeAvatarThunk } from "@/lib/store/auth-slice";

export function useRemoveAvatar() {
  const [pending, setPending] = useState(false);
  const dispatch = useAppDispatch();

  async function removeAvatar(): Promise<{ success: true } | { success: false; message: string }> {
    if (pending) return { success: false, message: "The profile photo is already being removed." };

    setPending(true);

    try {
      const result = await dispatch(removeAvatarThunk()).unwrap();
      return result.success ? { success: true } : { success: false, message: result.message };
    } finally {
      setPending(false);
    }
  }

  return { pending, removeAvatar };
}
