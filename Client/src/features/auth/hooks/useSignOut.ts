"use client";

import { useState } from "react";
import { useAppDispatch } from "@/lib/store/hooks";
import { signOutThunk } from "@/lib/store/auth-slice";

export function useSignOut(scope: "current" | "all" = "current") {
  const [pending, setPending] = useState(false);
  const dispatch = useAppDispatch();

  async function signOut(): Promise<void> {
    if (pending) return;

    setPending(true);

    try {
      // The thunk revokes the refresh token and clears the cookie server-side, then drops the
      // access token in memory even if the call failed, so the store lands on an anonymous user
      // either way and the chrome re-renders without any extra bookkeeping here.
      await dispatch(signOutThunk(scope));
    } finally {
      setPending(false);
    }
  }

  return { pending, signOut };
}
