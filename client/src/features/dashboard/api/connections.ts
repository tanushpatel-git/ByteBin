import { apiFetch, type ApiResponse } from "@/lib/http/api-client";

export type ConnectionStatus = "pending" | "accepted" | "rejected";

/** The safe, public slice of an account shown on a connection card. */
export type ConnectionProfile = {
  id: string;
  name: string;
  role: string;
  merchantCode: string;
  avatarUrl: string;
};

export type ConnectionRequest = {
  id: string;
  status: ConnectionStatus;
  createdAt: string;
  updatedAt: string;
  /** The requester in the received list, or the code owner in the sent list. */
  user: ConnectionProfile;
};

export type ConnectionRequests = {
  role: string;
  incoming: ConnectionRequest[];
  outgoing: ConnectionRequest[];
};

export type MerchantLookup = {
  profile: ConnectionProfile;
  request: { id: string; status: ConnectionStatus } | null;
};

export type SentRequest = {
  created: boolean;
  request: { id: string; status: ConnectionStatus };
};

export function lookupMerchant(merchantCode: string): Promise<ApiResponse<MerchantLookup>> {
  return apiFetch<MerchantLookup>(`/api/connections/lookup?merchantCode=${encodeURIComponent(merchantCode)}`);
}

export function sendConnectionRequest(merchantCode: string): Promise<ApiResponse<SentRequest>> {
  return apiFetch<SentRequest>("/api/connections/requests", {
    method: "POST",
    body: JSON.stringify({ merchantCode }),
  });
}

export function getConnectionRequests(): Promise<ApiResponse<ConnectionRequests>> {
  return apiFetch<ConnectionRequests>("/api/connections/requests");
}

/** Everyone connected to the signed-in owner — the accounts whose repo access can be managed. */
export function getAcceptedViewers(): Promise<ApiResponse<{ viewers: ConnectionProfile[] }>> {
  return apiFetch<{ viewers: ConnectionProfile[] }>("/api/connections/viewers");
}

export function respondToConnectionRequest(
  id: string,
  action: "accept" | "reject",
): Promise<ApiResponse<{ request: { id: string; status: ConnectionStatus } }>> {
  return apiFetch<{ request: { id: string; status: ConnectionStatus } }>(`/api/connections/requests/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ action }),
  });
}

/** Ends an accepted connection. Only the merchant-code owner can call this. */
export function disconnectConnection(id: string): Promise<ApiResponse<{ request: { id: string } }>> {
  return apiFetch<{ request: { id: string } }>(`/api/connections/requests/${id}`, {
    method: "DELETE",
  });
}
