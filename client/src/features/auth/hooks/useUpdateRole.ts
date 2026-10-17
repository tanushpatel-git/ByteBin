"use client";

import { useState } from "react";
import type { AuthRole } from "@/features/auth/types";
import { useAppDispatch } from "@/lib/store/hooks";
import { updateRoleThunk } from "@/lib/store/auth-slice";

export function useUpdateRole() {
  const [pending, setPending] = useState(false);
  const dispatch = useAppDispatch();

  async function updateRole(role: AuthRole): Promise<{ success: true } | { success: false; message: string }> {
    if (pending) return { success: false, message: "Role is already being saved." };

    setPending(true);

    try {
      const result = await dispatch(updateRoleThunk(role)).unwrap();
      return result.success ? { success: true } : { success: false, message: result.message };
    } finally {
      setPending(false);
    }
  }

  return { pending, updateRole };
}