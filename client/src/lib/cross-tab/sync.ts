"use client";

import type { QueryClient } from "@tanstack/react-query";
import {
  getAuthSnapshot,
  setAuthSnapshot,
  subscribeToAuth,
  type AuthSnapshot,
} from "@/lib/auth/auth-store";

type QueryKey = readonly unknown[];

type Message =
  | { type: "auth"; source: string; snapshot: AuthSnapshot }
  | { type: "query-invalidate"; source: string; queryKey: QueryKey }
  | { type: "refresh-request"; source: string; requestId: string; token: string | null }
  | { type: "refresh-offer"; source: string; requestId: string; snapshot: AuthSnapshot };

type LockManagerLike = {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
};

const CHANNEL_NAME = "bytebin:cross-tab";
const REFRESH_LOCK = "bytebin:refresh";
const PEER_TIMEOUT_MS = 100;

const tabId = (() => {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to a non-cryptographic id; this only has to be unique among open tabs.
  }

  return `tab-${Math.random().toString(36).slice(2)}-${Date.now()}`;
})();

let channel: BroadcastChannel | null = null;
let queryClientRef: QueryClient | null = null;
let started = false;
let refCount = 0;
let applyingRemote = false;
let lastUserId: string | null = null;
const cleanupFns: Array<() => void> = [];

function supported(): boolean {
  return typeof window !== "undefined" && typeof BroadcastChannel !== "undefined";
}

function getChannel(): BroadcastChannel | null {
  if (!supported()) return null;

  if (!channel) {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      channel = null;
    }
  }

  return channel;
}

function post(message: Message): void {
  const bus = getChannel();
  if (!bus) return;

  try {
    bus.postMessage(message);
  } catch {
    // A channel can be closed mid-unload; a failed sync must never break the caller.
  }
}

/**
 * Reads the `exp` claim without verifying the signature — the server remains the authority on the
 * token. Used only to decide whether adopting a sibling tab's token saves a refresh round trip.
 */
export function isTokenFresh(token: string | null, skewMs = 10_000): boolean {
  if (!token) return false;

  try {
    const payload = token.split(".")[1];
    if (!payload) return false;

    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const claims = JSON.parse(atob(padded)) as { exp?: unknown };

    return typeof claims.exp === "number" && claims.exp * 1000 - Date.now() > skewMs;
  } catch {
    return false;
  }
}

/** Applies a snapshot that came from another tab without echoing it back onto the channel. */
export function adoptPeerSnapshot(snapshot: NonNullable<AuthSnapshot>): void {
  applyingRemote = true;
  try {
    setAuthSnapshot(snapshot);
  } finally {
    applyingRemote = false;
  }
}

/** Tells sibling tabs that server state behind `queryKey` changed and they should refetch it. */
export function broadcastQueryInvalidate(queryKey: QueryKey): void {
  post({ type: "query-invalidate", source: tabId, queryKey: [...queryKey] });
}

/**
 * Asks sibling tabs for a fresher access token before rotating the refresh cookie ourselves.
 * A tab that already refreshed answers with its snapshot, so the caller can adopt it and skip the
 * round trip. Resolves to null when no peer has a token different from `excludeToken`.
 */
export function requestPeerToken(
  excludeToken: string | null,
  timeoutMs = PEER_TIMEOUT_MS,
): Promise<AuthSnapshot> {
  const bus = getChannel();
  if (!bus) return Promise.resolve(null);

  const requestId = `${tabId}:${Date.now()}:${Math.random().toString(36).slice(2)}`;

  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const finish = (snapshot: AuthSnapshot) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      bus.removeEventListener("message", onMessage);
      resolve(snapshot);
    };

    const onMessage = (event: MessageEvent<Message>) => {
      const message = event.data;
      if (!message || message.type !== "refresh-offer" || message.requestId !== requestId) return;
      if (message.source === tabId) return;
      if (!message.snapshot || message.snapshot.accessToken === excludeToken) return;
      if (!isTokenFresh(message.snapshot.accessToken)) return;

      finish(message.snapshot);
    };

    timer = setTimeout(() => finish(null), timeoutMs);
    bus.addEventListener("message", onMessage);
    post({ type: "refresh-request", source: tabId, requestId, token: excludeToken });
  });
}

/**
 * Serializes refresh rotations across tabs. Web Locks are origin-wide and released automatically
 * if a tab crashes; browsers without them fall back to the per-tab single-flight in api-client.
 */
export function withRefreshLock<T>(run: () => Promise<T>): Promise<T> {
  const locks =
    typeof navigator !== "undefined"
      ? (navigator as unknown as { locks?: LockManagerLike }).locks
      : undefined;

  if (!locks) return run();

  return locks.request(REFRESH_LOCK, run);
}

function applyRemoteSnapshot(snapshot: AuthSnapshot): void {
  applyingRemote = true;
  try {
    setAuthSnapshot(snapshot);
  } finally {
    applyingRemote = false;
  }
}

function handleMessage(event: MessageEvent<Message>): void {
  const message = event.data;
  if (!message || message.source === tabId) return;

  switch (message.type) {
    case "auth":
      applyRemoteSnapshot(message.snapshot);
      break;

    case "query-invalidate":
      if (queryClientRef) void queryClientRef.invalidateQueries({ queryKey: message.queryKey });
      break;

    case "refresh-request": {
      const snapshot = getAuthSnapshot();
      if (!snapshot || snapshot.accessToken === message.token) return;
      if (!isTokenFresh(snapshot.accessToken)) return;

      post({
        type: "refresh-offer",
        source: tabId,
        requestId: message.requestId,
        snapshot,
      });
      break;
    }

    case "refresh-offer":
      // Consumed by requestPeerToken's own listener.
      break;
  }
}

function start(): void {
  if (started) return;
  started = true;

  const bus = getChannel();
  if (bus) bus.addEventListener("message", handleMessage);

  const unsubscribeAuth = subscribeToAuth((snapshot) => {
    const nextUserId = snapshot?.user.id ?? null;

    // A sign-out or an account switch must not leave the previous user's fetched data in the
    // cache. Profile updates keep the same id, so they do not trigger a clear.
    if (nextUserId !== lastUserId) {
      lastUserId = nextUserId;
      queryClientRef?.clear();
    }

    // Adopting a remote snapshot already came from this channel; echoing it back would loop.
    if (applyingRemote) return;

    post({ type: "auth", source: tabId, snapshot });
  });

  cleanupFns.push(() => {
    if (bus) bus.removeEventListener("message", handleMessage);
    unsubscribeAuth();
  });
}

function stop(): void {
  if (!started) return;
  started = false;

  while (cleanupFns.length) cleanupFns.pop()?.();
  lastUserId = null;
}

/**
 * Mounted once by the QueryProvider. Returns a cleanup that is safe under StrictMode's
 * mount/unmount/remount cycle because it is reference-counted.
 */
export function initCrossTabSync(queryClient: QueryClient): () => void {
  queryClientRef = queryClient;
  refCount += 1;
  start();

  return () => {
    refCount -= 1;
    if (refCount > 0) return;

    refCount = 0;
    queryClientRef = null;
    stop();
  };
}
