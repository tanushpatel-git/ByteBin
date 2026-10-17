"use client";

import { useState } from "react";
import { useAppDispatch } from "@/lib/store/hooks";
import { deleteAccountThunk } from "@/lib/store/auth-slice";

export function useDeleteAccount() {
  const [pending, setPending] = useState(false);
  const dispatch = useAppDispatch();

  async function deleteAccount(): Promise<{ success: true } | { success: false; message: string }> {
    if (pending) return { success: false, message: "Account deletion is already in progress." };

    setPending(true);

    try {
      return await dispatch(deleteAccountThunk()).unwrap();
    } finally {
      setPending(false);
    }
  }

  return { pending, deleteAccount };
}
