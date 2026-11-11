"use client";

import { useState } from "react";
import NextImage from "next/image";
import { Check, Inbox, LoaderCircle, Unlink, UserRound, X } from "lucide-react";
import { avatarSrc } from "../lib/avatar";
import { useConnectionRequests } from "../hooks/useConnectionRequests";
import type { ConnectionRequest, ConnectionStatus } from "../api/connections";

const styles = {
  card: "rounded-[18px] border border-[#e8e3d8] bg-white p-5 max-[600px]:p-[15px]",
  cardHeading: "mb-[19px] flex items-center gap-3 [&_h2]:text-sm [&_h2]:font-semibold [&_p]:mt-1 [&_p]:text-[10px] [&_p]:text-[#77796f]",
  icon: "grid size-10 shrink-0 place-items-center rounded-full bg-[#f2efe6] text-[#292b24]",
  count: "ml-auto shrink-0 rounded-full bg-[#f2efe6] px-2.5 py-1 text-[9px] font-semibold text-[#55584f]",
  tabs: "mb-3 flex flex-wrap items-center gap-2",
  filters: "mb-4 flex flex-wrap items-center gap-2",
  tab: "cursor-pointer rounded-full border px-3 py-1 text-[10px]",
  tabActive: "border-[#252721] bg-[#252721] text-white",
  tabIdle: "border-[#e8e3d8] bg-transparent text-[#52554e]",
  list: "grid gap-3",
  item: "flex items-start gap-3 rounded-lg border border-[#e8e3d8] bg-white p-[14px] max-[560px]:flex-wrap",
  avatar: "grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border border-[#e8e3d8] bg-[#f2efe6] text-sm text-[#30332b] [&_img]:size-full [&_img]:object-cover",
  body: "grid min-w-0 flex-1 gap-[3px]",
  name: "text-xs font-semibold text-[#252721]",
  meta: "text-[10px] text-[#77796f]",
  code: "font-mono text-[9px] tracking-[.3px] text-[#8a8c83]",
  status: "inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold",
  statusPending: "bg-[#f1ead2] text-[#806a2f]",
  statusAccepted: "bg-[#e3ecdc] text-[#4a6a3d]",
  statusRejected: "bg-[#f3e3dd] text-[#8d4437]",
  actions: "flex shrink-0 items-center gap-2 max-[560px]:w-full max-[560px]:justify-end",
  acceptButton: "inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[7px] border border-[#252721] bg-[#252721] px-3 text-[10px] text-white hover:bg-[#3b3d35] disabled:cursor-wait disabled:opacity-55",
  rejectButton: "inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[7px] border border-[#d6d5c9] bg-transparent px-3 text-[10px] text-[#393b34] hover:bg-[#f0efe5] disabled:cursor-wait disabled:opacity-55",
  disconnectButton: "inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[7px] border border-[#e0c9c2] bg-transparent px-3 text-[10px] text-[#8d4437] hover:bg-[#f7eeea] disabled:cursor-wait disabled:opacity-55",
  empty: "py-10 text-center text-xs text-[#77796f]",
  loading: "flex items-center justify-center gap-2 py-10 text-xs text-[#77796f]",
  error: "mb-3 text-[11px] text-[#8d4437]",
};

const DIRECTIONS = ["Received", "Sent"] as const;
type Direction = (typeof DIRECTIONS)[number];

const FILTERS = ["All", "Pending", "Accepted", "Rejected"] as const;
type Filter = (typeof FILTERS)[number];

const statusLabel: Record<ConnectionStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  rejected: "Rejected",
};

const statusStyle: Record<ConnectionStatus, string> = {
  pending: styles.statusPending,
  accepted: styles.statusAccepted,
  rejected: styles.statusRejected,
};

export function DeveloperSeekingPanel() {
  const { incoming, outgoing, isPending, respond, disconnect } = useConnectionRequests();
  const [direction, setDirection] = useState<Direction>("Received");
  const [filter, setFilter] = useState<Filter>("All");
  const [error, setError] = useState("");

  const received = direction === "Received";
  const visible = (received ? incoming : outgoing).filter((request) =>
    filter === "All" ? true : request.status === filter.toLowerCase(),
  );
  const pendingCount = incoming.filter((request) => request.status === "pending").length;
  const busyId = respond.isPending ? (respond.variables?.id ?? null) : null;
  const busyAction = respond.isPending ? (respond.variables?.action ?? null) : null;
  const disconnectingId = disconnect.isPending ? disconnect.variables : null;

  async function handleRespond(request: ConnectionRequest, action: "accept" | "reject") {
    setError("");
    const result = await respond.mutateAsync({ id: request.id, action });
    if (!result.success) setError(result.message);
  }

  async function handleDisconnect(request: ConnectionRequest) {
    setError("");
    const result = await disconnect.mutateAsync(request.id);
    if (!result.success) setError(result.message);
  }

  return (
    <section className={styles.card}>
      <div className={styles.cardHeading}>
        <span className={styles.icon}>
          <Inbox size={19} />
        </span>
        <div>
          <h2>Connection requests</h2>
          <p>Requests sent to your merchant code, plus the requests you have sent.</p>
        </div>
        {pendingCount > 0 && <span className={styles.count}>{pendingCount} pending</span>}
      </div>

      <div className={styles.tabs}>
        {DIRECTIONS.map((tab) => (
          <button
            key={tab}
            type="button"
            className={`${styles.tab} ${direction === tab ? styles.tabActive : styles.tabIdle}`}
            onClick={() => {
              setDirection(tab);
              setFilter("All");
            }}
          >
            {tab}
            {tab === "Received" && pendingCount > 0 ? ` (${pendingCount})` : ""}
          </button>
        ))}
      </div>

      <div className={styles.filters}>
        {FILTERS.map((tab) => (
          <button
            key={tab}
            type="button"
            className={`${styles.tab} ${filter === tab ? styles.tabActive : styles.tabIdle}`}
            onClick={() => setFilter(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {error && <p className={styles.error}>{error}</p>}

      {isPending ? (
        <p className={styles.loading}>
          <LoaderCircle size={14} className="animate-spin" />
          Loading requests…
        </p>
      ) : visible.length === 0 ? (
        <p className={styles.empty}>
          {filter === "All"
            ? received
              ? "No incoming requests yet."
              : "You haven’t sent any requests yet."
            : `No ${filter.toLowerCase()} ${received ? "incoming" : "sent"} requests.`}
        </p>
      ) : (
        <div className={styles.list}>
          {visible.map((request) => {
            const busy = busyId === request.id;
            const accepting = busy && busyAction === "accept";
            const rejecting = busy && busyAction === "reject";
            return (
              <article key={request.id} className={styles.item}>
                <span className={styles.avatar}>
                  {request.user.avatarUrl ? (
                    <NextImage src={avatarSrc(request.user.avatarUrl, 80)} alt="" width={40} height={40} unoptimized />
                  ) : request.user.name ? (
                    request.user.name.charAt(0).toUpperCase()
                  ) : (
                    <UserRound size={16} />
                  )}
                </span>

                <div className={styles.body}>
                  <strong className={styles.name}>{request.user.name}</strong>
                  <span className={styles.meta}>
                    {received ? "Wants to connect" : "You sent a request"} ·{" "}
                    {new Date(request.createdAt).toLocaleDateString()}
                  </span>
                  <code className={styles.code}>{request.user.merchantCode}</code>
                </div>

                <span className={`${styles.status} ${statusStyle[request.status]}`}>
                  {statusLabel[request.status]}
                </span>

                {received && request.status === "pending" && (
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.acceptButton}
                      disabled={respond.isPending}
                      onClick={() => void handleRespond(request, "accept")}
                    >
                      {accepting ? <LoaderCircle size={12} className="animate-spin" /> : <Check size={12} />}
                      Accept
                    </button>
                    <button
                      type="button"
                      className={styles.rejectButton}
                      disabled={respond.isPending}
                      onClick={() => void handleRespond(request, "reject")}
                    >
                      {rejecting ? <LoaderCircle size={12} className="animate-spin" /> : <X size={12} />}
                      Reject
                    </button>
                  </div>
                )}

                {received && request.status === "accepted" && (
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.disconnectButton}
                      disabled={disconnect.isPending}
                      onClick={() => void handleDisconnect(request)}
                    >
                      {disconnectingId === request.id ? (
                        <LoaderCircle size={12} className="animate-spin" />
                      ) : (
                        <Unlink size={12} />
                      )}
                      {disconnectingId === request.id ? "Ending…" : "Disconnect"}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
