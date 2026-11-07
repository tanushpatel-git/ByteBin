"use client";

import { useState, type FormEvent } from "react";
import NextImage from "next/image";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, LoaderCircle, Search, Send, UserRound, XCircle } from "lucide-react";
import { avatarSrc } from "../lib/avatar";
import { connectionRequestsQueryKey } from "../hooks/useConnectionRequests";
import {
  lookupMerchant,
  sendConnectionRequest,
  type ConnectionProfile,
  type ConnectionStatus,
} from "../api/connections";

const styles = {
  card: "rounded-[10px] border border-[#deded1] bg-white/25 p-5 max-[600px]:p-[15px]",
  cardHeading: "mb-[19px] flex items-center gap-3 [&_h2]:text-sm [&_h2]:font-semibold [&_p]:mt-1 [&_p]:text-[10px] [&_p]:text-[#77796f]",
  icon: "grid size-10 shrink-0 place-items-center rounded-full bg-[#efeee3] text-[#292b24]",
  form: "grid max-w-[620px] gap-[10px]",
  label: "text-[11px] font-semibold",
  inputRow: "flex gap-2 max-[520px]:flex-col",
  input: "h-[38px] w-full rounded-[7px] border border-[#deded1] bg-[#fbfaf3] px-[10px] font-mono text-[11px] tracking-[.3px] text-[#383a33] outline-none transition-colors focus:border-[#a4ab8d] disabled:opacity-60",
  primaryButton: "inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#252721] bg-[#252721] px-4 text-[10px] text-white hover:bg-[#3b3d35] disabled:cursor-wait disabled:opacity-55",
  secondaryButton: "inline-flex min-h-[35px] cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#252721] bg-[#252721] px-3 text-[10px] text-white hover:bg-[#3b3d35] disabled:cursor-not-allowed disabled:opacity-55",
  error: "text-[11px] text-[#8d4437]",
  success: "text-[11px] text-[#5e7258]",
  profile: "mt-4 flex max-w-[620px] items-start gap-[13px] rounded-xl border border-[#deded1] bg-[#fbfaf3] p-[15px] max-[520px]:flex-wrap",
  avatar: "grid size-[52px] shrink-0 place-items-center overflow-hidden rounded-full border border-[#deded1] bg-[#efeee3] text-lg text-[#30332b] [&_img]:size-full [&_img]:object-cover",
  profileBody: "grid min-w-0 flex-1 gap-[4px]",
  profileName: "text-[13px] font-semibold text-[#252721]",
  badge: "inline-flex w-fit items-center gap-1 rounded-full bg-[#e8eadf] px-2 py-0.5 text-[9px] font-semibold text-[#4a5a3a]",
  code: "font-mono text-[10px] tracking-[.3px] text-[#6e7166]",
  profileActions: "flex shrink-0 flex-col items-end justify-center gap-2 max-[520px]:w-full max-[520px]:items-stretch",
  status: "flex items-center gap-1.5 text-[10px]",
  statusPending: "text-[#806a2f]",
  statusAccepted: "text-[#4a6a3d]",
  statusRejected: "text-[#8d4437]",
  hint: "mt-4 max-w-[620px] rounded-[7px] border border-[#e1e1d7] bg-[#f6f6ec] px-3 py-2 text-[10px] leading-[1.5] text-[#6e7166]",
};

const statusCopy: Record<ConnectionStatus, string> = {
  pending: "Request pending approval",
  accepted: "Connected",
  rejected: "Previous request was declined",
};

function StatusIcon({ status }: { status: ConnectionStatus }) {
  if (status === "accepted") return <CheckCircle2 size={12} />;
  if (status === "rejected") return <XCircle size={12} />;
  return <Clock3 size={12} />;
}

export function StudentSeekingPanel() {
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [profile, setProfile] = useState<ConnectionProfile | null>(null);
  const [request, setRequest] = useState<{ id: string; status: ConnectionStatus } | null>(null);
  const [searching, setSearching] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function updateCode(value: string) {
    setCode(value);
    if (profile || request || error || message) {
      setProfile(null);
      setRequest(null);
      setError("");
      setMessage("");
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const merchantCode = code.trim();
    if (!merchantCode) {
      setError("Enter a merchant code to search.");
      return;
    }

    setSearching(true);
    setError("");
    setMessage("");

    const result = await lookupMerchant(merchantCode);
    setSearching(false);

    if (!result.success) {
      setProfile(null);
      setRequest(null);
      setError(result.message);
      return;
    }

    setProfile(result.profile);
    setRequest(result.request);
  }

  async function handleSend() {
    if (!profile) return;

    setSending(true);
    setError("");
    setMessage("");

    const result = await sendConnectionRequest(profile.merchantCode);
    setSending(false);

    if (!result.success) {
      setError(result.message);
      return;
    }

    setRequest(result.request);
    void queryClient.invalidateQueries({ queryKey: connectionRequestsQueryKey });

    if (result.request.status === "accepted") {
      setMessage(`You are already connected with ${profile.name}.`);
    } else if (result.created) {
      setMessage("Request sent. The code owner will be notified.");
    } else {
      setMessage("You already have a pending request with this person.");
    }
  }

  const canSend = !request || request.status === "rejected";

  return (
    <section className={styles.card}>
      <div className={styles.cardHeading}>
        <span className={styles.icon}>
          <UserRound size={19} />
        </span>
        <div>
          <h2>Find by merchant code</h2>
          <p>Enter any merchant code to see the person behind it and request a connection.</p>
        </div>
      </div>

      <form className={styles.form} onSubmit={handleSearch}>
        <label className={styles.label} htmlFor="merchant-code">
          Merchant code
        </label>
        <div className={styles.inputRow}>
          <input
            id="merchant-code"
            className={styles.input}
            value={code}
            onChange={(event) => updateCode(event.target.value)}
            placeholder="e.g. V1StGXR8_Z"
            autoComplete="off"
            spellCheck={false}
            disabled={searching || sending}
          />
          <button className={styles.primaryButton} type="submit" disabled={searching || sending}>
            {searching ? <LoaderCircle size={14} className="animate-spin" /> : <Search size={14} />}
            {searching ? "Searching…" : "Search"}
          </button>
        </div>
        {error && <p className={styles.error}>{error}</p>}
        {message && <p className={styles.success}>{message}</p>}
      </form>

      {!profile && !error && (
        <p className={styles.hint}>
          Every account has a merchant code on its profile. Requests go straight to the code owner’s notifications.
        </p>
      )}

      {profile && (
        <article className={styles.profile}>
          <span className={styles.avatar}>
            {profile.avatarUrl ? (
              <NextImage src={avatarSrc(profile.avatarUrl, 104)} alt="" width={52} height={52} unoptimized />
            ) : (
              profile.name.charAt(0).toUpperCase()
            )}
          </span>

          <div className={styles.profileBody}>
            <strong className={styles.profileName}>{profile.name}</strong>
            <span className={styles.badge}>
              {profile.role === "developer" ? "Developer" : "Student"}
            </span>
            <code className={styles.code}>{profile.merchantCode}</code>
            {request && (
              <span
                className={`${styles.status} ${
                  request.status === "accepted"
                    ? styles.statusAccepted
                    : request.status === "rejected"
                      ? styles.statusRejected
                      : styles.statusPending
                }`}
              >
                <StatusIcon status={request.status} />
                {statusCopy[request.status]}
              </span>
            )}
          </div>

          <div className={styles.profileActions}>
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={() => void handleSend()}
              disabled={!canSend || sending}
            >
              {sending ? <LoaderCircle size={13} className="animate-spin" /> : <Send size={13} />}
              {sending
                ? "Sending…"
                : request?.status === "accepted"
                  ? "Connected"
                  : request?.status === "pending"
                    ? "Request pending"
                    : request?.status === "rejected"
                      ? "Send request again"
                      : "Send connection request"}
            </button>
          </div>
        </article>
      )}
    </section>
  );
}
