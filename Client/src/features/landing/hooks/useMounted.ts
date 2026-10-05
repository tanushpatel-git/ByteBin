"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * False during SSR and on the hydration render, true from the next one onwards.
 *
 * The landing page is statically prerendered, so the server can only ever emit the anonymous header.
 * Reading session state directly would let a fast bootstrap flip it to `ready` before React
 * hydrates, and React would then find the client markup disagrees with the prerendered HTML.
 * `useSyncExternalStore` is the primitive built for exactly this: React uses the `getServerSnapshot`
 * for the hydration render and only then starts trusting the client snapshot, so the two agree by
 * construction rather than by timing.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
