"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { broadcastQueryInvalidate } from "@/lib/cross-tab/sync";
import {
  disconnectConnection,
  getConnectionRequests,
  respondToConnectionRequest,
  type ConnectionRequest,
} from "../api/connections";
import { seekingViewersQueryKey } from "./useSeekingManagement";

export const connectionRequestsQueryKey = ["dashboard", "connection-requests"] as const;

export function useConnectionRequests() {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: connectionRequestsQueryKey,
    queryFn: () => getConnectionRequests(),
  });

  const incoming: ConnectionRequest[] = data && data.success ? (data.incoming ?? []) : [];
  const outgoing: ConnectionRequest[] = data && data.success ? (data.outgoing ?? []) : [];

  const respond = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "reject" }) =>
      respondToConnectionRequest(id, action),
    onSuccess: (result) => {
      // The server is the source of truth for status, so refetch instead of patching locally.
      if (!result.success) return;
      void queryClient.invalidateQueries({ queryKey: connectionRequestsQueryKey });
      broadcastQueryInvalidate(connectionRequestsQueryKey);
    },
  });

  // Breaking a connection also removes the viewer from Seeking Management, so that list is refreshed.
  const disconnect = useMutation({
    mutationFn: (id: string) => disconnectConnection(id),
    onSuccess: (result) => {
      if (!result.success) return;
      void queryClient.invalidateQueries({ queryKey: connectionRequestsQueryKey });
      void queryClient.invalidateQueries({ queryKey: seekingViewersQueryKey });
      broadcastQueryInvalidate(connectionRequestsQueryKey);
      broadcastQueryInvalidate(seekingViewersQueryKey);
    },
  });

  return { incoming, outgoing, isPending, respond, disconnect };
}
