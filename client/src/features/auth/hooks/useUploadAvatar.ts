"use client";

import { useState } from "react";
import { useAppDispatch } from "@/lib/store/hooks";
import { uploadAvatarThunk } from "@/lib/store/auth-slice";

export function useUploadAvatar() {
  const [pending, setPending] = useState(false);
  const dispatch = useAppDispatch();

  async function uploadAvatar(file: File): Promise<{ success: true } | { success: false; message: string }> {
    if (pending) return { success: false, message: "A profile photo is already being uploaded." };

    setPending(true);

    try {
      const result = await dispatch(uploadAvatarThunk(file)).unwrap();
      return result.success ? { success: true } : { success: false, message: result.message };
    } finally {
      setPending(false);
    }
  }

  return { pending, uploadAvatar };
}
