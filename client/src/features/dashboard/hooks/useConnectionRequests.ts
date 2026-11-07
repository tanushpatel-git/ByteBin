"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getConnectionRequests,
  respondToConnectionRequest,
  type ConnectionRequest,
} from "../api/connections";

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
      if (result.success) void queryClient.invalidateQueries({ queryKey: connectionRequestsQueryKey });
    },
  });

  return { incoming, outgoing, isPending, respond };
}
