"use client";

import { useState, useRef, useEffect } from "react";
import { Bot, History, Mic, Plus, Send, Sparkles, Square, Trash2, User2, Save } from "lucide-react";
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
  "Find merchant code #ahsakujs",
  "Send a join request to #ahsakujs",
  "Show my waiting-area posts",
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
    <div className="flex h-full min-h-[560px] flex-col overflow-hidden rounded-[20px] border border-[#e7e7de] bg-white shadow-[0_16px_45px_#25272112]">
      <header className="flex items-center justify-between gap-3 border-b border-[#e7e7de] bg-[#f8f8f3] px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-[12px] bg-[#e9eddf] text-[#5f704a]">
            <Bot size={19} />
          </span>
          <div>
            <h1 className="text-[14px] font-semibold text-[#252721]">Tlux</h1>
            <p className="text-[10px] text-[#777a70]">One agent for text and voice. Same tools, same permissions.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {historyNotice && <span className="text-[10px] text-[#5f704a]">{historyNotice}</span>}
          <button
            onClick={startNewConversation}
            className="inline-flex h-9 items-center gap-2 rounded-[9px] border border-[#d6d5c9] bg-white px-3 text-[11px] font-medium text-[#393b34] transition hover:bg-[#f0efe5]"
          >
            <Plus size={14} /> New chat
          </button>
          <button
            onClick={() => setShowHistory((open) => !open)}
            className={`inline-flex h-9 items-center gap-2 rounded-[9px] border px-3 text-[11px] font-medium transition ${showHistory ? "border-[#87956f] bg-[#e9eddf] text-[#393b34]" : "border-[#d6d5c9] bg-white text-[#393b34] hover:bg-[#f0efe5]"}`}
          >
            <History size={14} /> History ({conversations.length})
          </button>
          <button
            onClick={() => void saveHistory()}
            disabled={!messages.length || loading || saving}
            className="inline-flex h-9 items-center gap-2 rounded-[9px] border border-[#d6d5c9] bg-white px-3 text-[11px] font-medium text-[#393b34] transition hover:bg-[#f0efe5] disabled:cursor-not-allowed disabled:opacity-50"
            title="Save this conversation to your account"
          >
            <Save size={14} /> {saving ? "Saving…" : "Save history"}
          </button>
          {listening && (
            <span className="inline-flex items-center gap-2 rounded-full border border-[#f0d6d6] bg-[#fdf1f1] px-3 py-1 text-[10px] font-medium text-[#8b5b61]">
              <span className="size-2 animate-pulse rounded-full bg-[#8b5b61]" /> Listening
            </span>
          )}
        </div>
      </header>

      {showHistory && (
        <section className="max-h-56 overflow-y-auto border-b border-[#e7e7de] bg-white px-4 py-3" aria-label="Saved conversations">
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

      <div className="flex-1 space-y-4 overflow-y-auto bg-[#fbfaf3] px-5 py-5">
        {messages.length === 0 && (
          <div className="mx-auto max-w-2xl">
            <div className="rounded-[18px] border border-[#e4e6dc] bg-white p-6 text-center shadow-sm">
              <span className="mx-auto grid size-12 place-items-center rounded-[14px] bg-[#e9eddf] text-[#5f704a]">
                <Sparkles size={22} />
              </span>
              <h2 className="mt-4 text-[15px] font-semibold text-[#252721]">Start a conversation</h2>
              <p className="mt-2 text-[11px] leading-[1.7] text-[#777a70]">
                Ask ByteBin to find a merchant, send a join request, or manage posts. You can type or speak.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => void sendText(s)}
                    className="rounded-full border border-[#d6d5c9] bg-[#fbfaf3] px-4 py-2 text-[11px] font-medium text-[#393b34] transition hover:border-[#87956f] hover:bg-[#e9eddf]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`flex items-end gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            {m.role === "assistant" && (
              <span className="mb-1 grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#e9eddf] text-[#5f704a]">
                <Bot size={15} />
              </span>
            )}
            <div
              className={`max-w-[78%] rounded-[16px] px-4 py-3 text-[12px] leading-[1.7] shadow-sm ${
                m.role === "user"
                  ? "rounded-br-[6px] bg-[#252721] text-white"
                  : "rounded-bl-[6px] border border-[#e7e7de] bg-white text-[#171916]"
              }`}
            >
              {m.role === "assistant" ? <AiMarkdown content={m.content} /> : m.content}
            </div>
            {m.role === "user" && (
              <span className="mb-1 grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#252721] text-white">
                <User2 size={15} />
              </span>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-end gap-2">
            <span className="mb-1 grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#e9eddf] text-[#5f704a]">
              <Bot size={15} />
            </span>
            <div className="rounded-[16px] rounded-bl-[6px] border border-[#e7e7de] bg-white px-4 py-3 shadow-sm">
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

      <footer className="border-t border-[#e7e7de] bg-white px-5 py-4">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Type a message or use the mic…"
            className="h-11 flex-1 rounded-[10px] border border-[#deded1] bg-[#fbfaf3] px-4 text-[12px] text-[#171916] outline-none transition focus:border-[#87956f] focus:bg-white"
          />
          <button
            onClick={toggleVoice}
            className={`inline-flex h-11 items-center gap-2 rounded-[10px] border px-4 text-[11px] font-medium transition ${
              listening
                ? "border-[#f0d6d6] bg-[#fdf1f1] text-[#8b5b61]"
                : "border-[#d6d5c9] bg-[#fbfaf3] text-[#393b34] hover:bg-[#f0efe5]"
            }`}
          >
            <Mic size={15} /> {listening ? "Listening…" : "Mic"}
          </button>
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-[#252721] px-5 text-[11px] font-semibold text-white transition hover:bg-[#3a3d34] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send size={15} /> Send
          </button>
          <button
            onClick={stopSpeech}
            className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-[#d6d5c9] bg-[#fbfaf3] px-4 text-[11px] font-medium text-[#393b34] transition hover:bg-[#f0efe5]"
          >
            <Square size={15} /> Stop
          </button>
        </div>

      </footer>
    </div>
  );
}
