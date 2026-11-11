"use client";

import { useState, useRef, useEffect } from "react";
import { Bot, BookOpen, Check, History, Mic, Plus, Search, Send, Sparkles, Square, Trash2, User2, UsersRound, Save } from "lucide-react";
import { apiFetch } from "@/lib/http/api-client";
import { AiMarkdown } from "@/components/AiMarkdown";

type Msg = { id: string; role: "user" | "assistant"; content: string };
type Conversation = { id: string; title: string; updatedAt: string };

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results?: ArrayLike<{ [i: number]: { transcript?: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const suggestions = [
  { text: "Find merchant code #ahsakujs", icon: Search, label: "Find a merchant" },
  { text: "Send a join request to #ahsakujs", icon: UsersRound, label: "Connect with someone" },
  { text: "Show my waiting-area posts", icon: BookOpen, label: "Explore posts" },
];

export default function AssistantChat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [saving, setSaving] = useState(false);
  const [historyNotice, setHistoryNotice] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [conversationSummary, setConversationSummary] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    void apiFetch<{ conversations: Conversation[] }>("/api/assistant/history")
      .then((res) => {
        if (cancelled || !res.success) return;
        setConversations(res.conversations || []);
        const latest = res.conversations?.[0];
        if (!latest) return;
        void apiFetch<{ messages: { role: "user" | "assistant"; content: string }[]; summary: string }>(
          `/api/assistant/history?conversationId=${encodeURIComponent(latest.id)}`,
        ).then((conversation) => {
          if (cancelled || !conversation.success) return;
          setActiveConversationId(latest.id);
          setMessages(conversation.messages.map((message) => ({ ...message, id: crypto.randomUUID() })));
          setConversationSummary(conversation.summary || "");
          setHistoryNotice(conversation.summary ? "Continued chat with a summary of earlier turns" : "Continued your most recent saved chat");
        });
      })
      .catch(() => { /* A history read failure should not block a new chat. */ });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript ?? "";
      if (text) setInput((prev) => (prev ? prev + " " : "") + text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendText = async (text: string) => {
    const value = text.trim();
    if (!value || loading) return;
    setError("");
    setHistoryNotice("");
    const userMsg: Msg = { id: crypto.randomUUID(), role: "user", content: value };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await apiFetch<{ reply: string; summary: string }>("/api/assistant/chat", {
        method: "POST",
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })), summary: conversationSummary }),
      });
      if (!res.success) {
        setError(res.message);
        return;
      }
      const aiMsg: Msg = { id: crypto.randomUUID(), role: "assistant", content: res.reply };
      setMessages((prev) => [...prev, aiMsg]);
      setConversationSummary(res.summary || "");
      if ("speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance(res.reply);
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const send = () => void sendText(input);

  const toggleVoice = () => {
    const rec = recRef.current;
    if (!rec) {
      setError("Speech recognition is not supported in this browser.");
      return;
    }
    if (listening) {
      rec.stop();
      setListening(false);
    } else {
      setError("");
      setListening(true);
      rec.start();
    }
  };

  const stopSpeech = () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  };

  const startNewConversation = () => {
    setActiveConversationId(null);
    setConversationSummary("");
    setMessages([]);
    setInput("");
    setError("");
    setHistoryNotice("");
    setShowHistory(false);
    stopSpeech();
  };

  const openConversation = async (conversation: Conversation) => {
    setError("");
    const res = await apiFetch<{ messages: { role: "user" | "assistant"; content: string }[]; summary: string }>(
      `/api/assistant/history?conversationId=${encodeURIComponent(conversation.id)}`,
    );
    if (!res.success) {
      setError(res.message || "Could not open this conversation.");
      return;
    }
    setActiveConversationId(conversation.id);
    setConversationSummary(res.summary || "");
    setMessages(res.messages.map((message) => ({ ...message, id: crypto.randomUUID() })));
    setInput("");
    setHistoryNotice(res.summary ? "Opened chat with a summary of earlier turns" : "Saved conversation opened");
    setShowHistory(false);
  };

  const deleteConversation = async (conversation: Conversation) => {
    const res = await apiFetch<{ message?: string }>(
      `/api/assistant/history?conversationId=${encodeURIComponent(conversation.id)}`,
      { method: "DELETE" },
    );
    if (!res.success) {
      setError(res.message || "Could not delete this conversation.");
      return;
    }
    setConversations((current) => current.filter((item) => item.id !== conversation.id));
    if (activeConversationId === conversation.id) startNewConversation();
    setHistoryNotice("Conversation deleted");
  };

  const saveHistory = async () => {
    if (!messages.length || saving || loading) return;
    setSaving(true);
    setError("");
    setHistoryNotice("");
    try {
      const conversationId = activeConversationId || crypto.randomUUID();
      const title = messages.find((message) => message.role === "user")?.content.slice(0, 80) || "Tlux conversation";
      const res = await apiFetch<{ message?: string }>("/api/assistant/history", {
        method: "POST",
        body: JSON.stringify({
          conversationId,
          summary: conversationSummary,
          messages: messages.map(({ role, content }) => ({ role, content })),
        }),
      });
      if (!res.success) {
        setError(res.message || "Could not save history.");
        return;
      }
      setActiveConversationId(conversationId);
      setConversations((current) => [
        { id: conversationId, title, updatedAt: new Date().toISOString() },
        ...current.filter((conversation) => conversation.id !== conversationId),
      ].slice(0, 50));
      setHistoryNotice(res.message || "History queued for saving");
    } catch {
      setError("Could not save history. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-[calc(100dvh-164px)] min-h-[420px] flex-col overflow-hidden rounded-[24px] border border-[#e8e3d8] bg-[#fffdf7] shadow-[0_18px_55px_#35423512] max-[850px]:h-[calc(100dvh-224px)] max-[850px]:min-h-[360px] max-[560px]:rounded-[18px]">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-[#e8e3d8] bg-[#fffdf7] px-4 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative grid size-11 shrink-0 place-items-center rounded-[15px] bg-[#315c4d] text-white shadow-[0_6px_16px_#315c4d2b]">
            <Bot size={19} />
            <span className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full border-2 border-[#fffdf7] bg-[#d8e8dc]"><span className="size-1.5 rounded-full bg-[#4f806b]" /></span>
          </span>
          <div>
            <div className="flex items-center gap-2"><h1 className="text-[16px] font-semibold tracking-[-.3px] text-[#252721]">Tlux</h1><span className="rounded-full bg-[#edf3ee] px-2 py-0.5 text-[8px] font-bold uppercase tracking-[.12em] text-[#315c4d]">Assistant</span></div>
            <p className="mt-0.5 text-[10px] text-[#777a70] max-[560px]:hidden">One agent for text and voice, with the same tools and permissions.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 max-[560px]:w-full max-[560px]:justify-between">
          {historyNotice && <span className="mr-1 inline-flex max-w-[240px] items-center gap-1.5 truncate rounded-full bg-[#edf3ee] px-2.5 py-1 text-[9px] font-medium text-[#315c4d] max-[560px]:hidden"><Check size={12} />{historyNotice}</span>}
          <button
            onClick={startNewConversation}
            className="inline-flex h-9 items-center gap-2 rounded-[11px] border border-[#e8e3d8] bg-[#fffdf7] px-3.5 text-[10px] font-semibold text-[#393b34] transition hover:border-[#c9d9ce] hover:bg-[#f5f8f4] max-[560px]:h-8 max-[560px]:gap-1.5 max-[560px]:px-2.5 max-[560px]:text-[10px]"
          >
            <Plus size={14} /> New chat
          </button>
          <button
            onClick={() => setShowHistory((open) => !open)}
            className={`inline-flex h-9 items-center gap-2 rounded-[11px] border px-3.5 text-[10px] font-semibold transition max-[560px]:h-8 max-[560px]:gap-1.5 max-[560px]:px-2.5 max-[560px]:text-[10px] ${showHistory ? "border-[#72917c] bg-[#d8e8dc] text-[#315c4d]" : "border-[#e8e3d8] bg-[#fffdf7] text-[#393b34] hover:border-[#c9d9ce] hover:bg-[#f5f8f4]"}`}
          >
            <History size={14} /> History ({conversations.length})
          </button>
          <button
            onClick={() => void saveHistory()}
            disabled={!messages.length || loading || saving}
            className="inline-flex h-9 items-center gap-2 rounded-[11px] bg-[#315c4d] px-3.5 text-[10px] font-semibold text-white transition hover:bg-[#264e42] disabled:cursor-not-allowed disabled:opacity-45 max-[560px]:h-8 max-[560px]:gap-1.5 max-[560px]:px-2.5 max-[560px]:text-[10px]"
            title="Save this conversation to your account"
          >
            <Save size={14} /> {saving ? "Saving…" : "Save history"}
          </button>
          {listening && (
            <span className="inline-flex items-center gap-2 rounded-full border border-[#f0d6d6] bg-[#fdf1f1] px-3 py-1 text-[10px] font-medium text-[#8b5b61] max-[560px]:hidden">
              <span className="size-2 animate-pulse rounded-full bg-[#8b5b61]" /> Listening
            </span>
          )}
        </div>
      </header>

      {showHistory && (
        <section className="max-h-56 shrink-0 overflow-y-auto border-b border-[#e8e3d8] bg-[#fffdf7] px-4 py-3 max-[560px]:max-h-40" aria-label="Saved conversations">
          {conversations.length === 0 ? (
            <p className="px-2 py-3 text-[11px] text-[#777a70]">No saved conversations yet. Click Save history to keep a chat.</p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conversation) => (
                <li key={conversation.id} className="flex items-center gap-2">
                  <button
                    onClick={() => void openConversation(conversation)}
                    className={`min-w-0 flex-1 rounded-lg px-3 py-2 text-left text-[11px] transition ${activeConversationId === conversation.id ? "bg-[#e9eddf] text-[#252721]" : "text-[#393b34] hover:bg-[#f8f8f3]"}`}
                  >
                    <span className="block truncate font-medium">{conversation.title}</span>
                    <span className="mt-0.5 block text-[9px] text-[#85877e]">{new Date(conversation.updatedAt).toLocaleString()}</span>
                  </button>
                  <button
                    onClick={() => void deleteConversation(conversation)}
                    aria-label={`Delete ${conversation.title}`}
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-[#85877e] transition hover:bg-[#fdf1f1] hover:text-[#8b5b61]"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[radial-gradient(ellipse_at_top,#e8f0e8_0%,#f5f2e9_52%)] px-4 py-5 sm:px-6 sm:py-6">
        {messages.length === 0 && (
          <div className="mx-auto flex min-h-full max-w-4xl flex-col justify-center py-5">
            <div className="mb-5 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-[19px] bg-[#315c4d] text-white shadow-[0_9px_24px_#315c4d2b]">
                <Sparkles size={24} />
              </span>
              <p className="mt-4 text-[9px] font-bold uppercase tracking-[.23em] text-[#668372]">Your ByteBin workspace assistant</p>
              <h2 className="mt-2 text-[clamp(22px,3vw,32px)] font-semibold leading-tight tracking-[-1px] text-[#252721]">What can I help you with?</h2>
              <p className="mx-auto mt-2 max-w-lg text-[11px] leading-[1.7] text-[#777a70] sm:text-[12px]">
                Ask Tlux to find a merchant, send a join request, or explore your posts. Type a message or use your voice.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {suggestions.map(({ text, icon: Icon, label }) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => void sendText(text)}
                  className="group flex min-h-[86px] items-center gap-3 rounded-[16px] border border-[#e5e5da] bg-[#fffdf7] p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#b8cebf] hover:bg-white hover:shadow-[0_10px_24px_#35423512]"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#edf3ee] text-[#315c4d] transition group-hover:bg-[#d8e8dc]"><Icon size={16} /></span>
                  <span className="min-w-0"><span className="block text-[10px] font-semibold text-[#30332c]">{label}</span><span className="mt-1 block text-[9px] leading-[1.45] text-[#777a70]">{text}</span></span>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`flex items-end gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            {m.role === "assistant" && (
              <span className="mb-1 grid size-9 shrink-0 place-items-center rounded-[13px] bg-[#315c4d] text-white shadow-sm">
                <Bot size={15} />
              </span>
            )}
            <div className={`flex max-w-[78%] flex-col gap-1 max-[560px]:max-w-[88%] ${m.role === "user" ? "items-end" : "items-start"}`}>
              <span className="px-1 text-[9px] font-semibold text-[#7d847c]">{m.role === "assistant" ? "Tlux" : "You"}</span>
              <div className={`break-words rounded-[18px] px-4 py-3 text-[12px] leading-[1.75] [overflow-wrap:anywhere] max-[560px]:px-3 ${m.role === "user" ? "rounded-br-[6px] bg-[#315c4d] text-white shadow-[0_8px_18px_#315c4d20]" : "rounded-bl-[6px] border border-[#e8e3d8] bg-[#fffdf7] text-[#252721] shadow-[0_5px_16px_#3542350a]"}`}>
                {m.role === "assistant" ? <AiMarkdown content={m.content} /> : <p className="whitespace-pre-wrap">{m.content}</p>}
              </div>
            </div>
            {m.role === "user" && (
              <span className="mb-1 grid size-9 shrink-0 place-items-center rounded-[13px] bg-[#d8e8dc] text-[#315c4d]">
                <User2 size={15} />
              </span>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-end gap-2">
            <span className="mb-1 grid size-9 shrink-0 place-items-center rounded-[13px] bg-[#315c4d] text-white">
              <Bot size={15} />
            </span>
            <div className="rounded-[18px] rounded-bl-[6px] border border-[#e8e3d8] bg-[#fffdf7] px-4 py-3 shadow-sm">
              <div className="flex gap-1">
                <span className="size-2 animate-bounce rounded-full bg-[#87956f] [animation-delay:-0.3s]" />
                <span className="size-2 animate-bounce rounded-full bg-[#87956f] [animation-delay:-0.15s]" />
                <span className="size-2 animate-bounce rounded-full bg-[#87956f]" />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="border-t border-[#f0d6d6] bg-[#fdf1f1] px-5 py-2 text-[11px] text-[#8b5b61]">
          {error}
        </div>
      )}

      <footer className="shrink-0 border-t border-[#e8e3d8] bg-[#fffdf7] px-4 py-3 sm:px-5 sm:py-4">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[9px] font-semibold uppercase tracking-[.13em] text-[#758078]">Message Tlux</span>
          <span className="text-[9px] text-[#96988f] max-[560px]:hidden">Press Enter to send</span>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-2 max-[560px]:grid-cols-[minmax(0,1fr)_auto_auto]">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Type a message or use the mic…"
            className="col-span-full h-12 min-w-0 rounded-[13px] border border-[#e8e3d8] bg-[#f5f2e9] px-4 text-[12px] text-[#171916] outline-none transition placeholder:text-[#96988f] focus:border-[#72917c] focus:bg-[#fffdf7] focus:ring-2 focus:ring-[#d8e8dc]"
          />
          <button
            onClick={toggleVoice}
            aria-label={listening ? "Stop voice input" : "Start voice input"}
            className={`inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border px-4 text-[10px] font-semibold transition ${
              listening
                ? "border-[#f0d6d6] bg-[#fdf1f1] text-[#8b5b61]"
                : "border-[#e8e3d8] bg-[#f5f2e9] text-[#393b34] hover:bg-[#f2efe6]"
            }`}
          >
            <Mic size={15} /> {listening ? "Listening…" : "Mic"}
          </button>
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#315c4d] px-5 text-[10px] font-semibold text-white shadow-[0_5px_14px_#315c4d24] transition hover:bg-[#264e42] disabled:cursor-not-allowed disabled:opacity-50 max-[560px]:px-3"
          >
            <Send size={15} /> Send
          </button>
          <button
            onClick={stopSpeech}
            aria-label="Stop assistant speech"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[#e8e3d8] bg-[#f5f2e9] px-4 text-[10px] font-semibold text-[#393b34] transition hover:bg-[#f2efe6] max-[560px]:px-3"
          >
            <Square size={15} /> Stop
          </button>
        </div>

      </footer>
    </div>
  );
}
