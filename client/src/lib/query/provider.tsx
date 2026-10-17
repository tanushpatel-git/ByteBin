"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * Server-state cache for data features (the Library list and repo creation). Auth stays in Redux +
 * the module-scoped token store; this provider only owns fetched data.
 *
 * Retries are kept deliberately small and refetch-on-focus is off: `apiFetch` already owns the
 * single-flight token refresh, and a background refetch storm would multiply `/api/auth/refresh`
 * rotations for no user benefit. Mutations never retry — a duplicate `createRepo` would mint a
 * second project.
 */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: 0,
          },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
