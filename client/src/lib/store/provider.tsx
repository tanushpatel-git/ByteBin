"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { getAuthSnapshot, subscribeToAuth } from "@/lib/auth/auth-store";
import { makeStore } from "./index";
import { bootstrapSessionThunk, sessionSnapshotChanged } from "./auth-slice";

/**
 * Owns the single store instance and the one-time session bootstrap. Subscribing to the token
 * store here is what keeps Redux in step with the access token, which `apiFetch` also rewrites on
 * refresh and forced logout.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(makeStore);
  const bootstrapped = useRef(false);

  useEffect(() => {
    const syncSnapshot = (snapshot: ReturnType<typeof getAuthSnapshot>) => {
      store.dispatch(sessionSnapshotChanged(snapshot));
    };
    const unsubscribe = subscribeToAuth(syncSnapshot);

    // If this provider is remounted during client navigation, the module-scoped auth snapshot
    // survives. Seed Redux from it so the header does not wait for the next refresh round trip.
    syncSnapshot(getAuthSnapshot());
    return unsubscribe;
  }, [store]);

  useEffect(() => {
    // Two bootstraps would exchange the refresh cookie twice; the second rotation can trip reuse
    // detection and log the user out. StrictMode's double-invoke is the exact case this guards.
    if (bootstrapped.current) return;

    bootstrapped.current = true;
    void store.dispatch(bootstrapSessionThunk());
  }, [store]);

  return <Provider store={store}>{children}</Provider>;
}
