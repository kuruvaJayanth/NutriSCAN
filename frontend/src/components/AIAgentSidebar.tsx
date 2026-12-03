import { apiUrl } from '../api';
import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Loader2,
  MessageCircle,
  Send,
  ShieldAlert,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { UserProfile } from "../types";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  guardrail?: boolean;
  sources?: string[];
}

interface AIAgentSidebarProps {
  userProfile: UserProfile;
  activeComparisonContext?: Record<string, unknown> | null;
}

const STARTER_QUESTIONS = [
  "Which food on my screen has the highest protein?",
  "Break down a typical South Indian thali",
  "Compare paneer vs boiled eggs vs chicken breast",
  "Low-sodium Indian breakfast ideas?",
];

export function AIAgentSidebar({
  userProfile,
  activeComparisonContext,
}: AIAgentSidebarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: "assistant",
      content:
        "Hi! I’m your **NutriSCAN AI Assistant**. Ask me anything about the foods on your screen, thali items, portion sizes, or high-protein / low-sodium swaps!",
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const nextMessages: ChatTurn[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];
    setMessages(nextMessages);
    setInput("");
    setSending(true);

    try {
      const res = await fetch(apiUrl("/api/agent/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: nextMessages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          user_profile: userProfile,
          active_comparison_context: activeComparisonContext || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Agent request failed.");
      }
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply,
          guardrail: Boolean(data.guardrail_triggered),
          sources: Array.isArray(data.sources_used) ? data.sources_used : [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err instanceof Error
              ? `Unable to reach AI backend: ${err.message}`
              : "Unable to connect to the AI Agent right now.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* Floating Chat Window */}
      {isOpen && (
        <div className="mb-3 flex h-[520px] w-[360px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-[#ff6363]/40 bg-[#0D0D12]/95 shadow-2xl shadow-black/80 backdrop-blur-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-zinc-900 via-zinc-900 to-amber-950/30 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff6363] to-orange-600 text-black shadow-md shadow-[#ff6363]/20">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-extrabold tracking-wider text-zinc-100 uppercase">
                    NutriSCAN AI Agent
                  </h3>
                  <span className="h-2 w-2 rounded-full bg-[#57c1ff] animate-pulse" />
                </div>
                <p className="text-[11px] text-zinc-400">
                  Online &bull; Ask nutrition questions
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              title="Close chat"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-2 ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.role === "assistant" && (
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#ff6363]/30 bg-[#ff6363]/15 text-[#ff6363]">
                    {msg.guardrail ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                  </div>
                )}

                <div
                  className={`max-w-[82%] rounded-2xl px-3 py-2 leading-relaxed whitespace-pre-line ${
                    msg.role === "user"
                      ? "bg-[#ff6363] font-semibold text-black"
                      : msg.guardrail
                      ? "border border-rose-500/40 bg-rose-950/60 text-rose-100"
                      : "border border-white/10 bg-[#101114]/95 text-zinc-200"
                  }`}
                >
                  {msg.content}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-1.5 border-t border-white/10 pt-1 text-[10px] text-zinc-400">
                      DB: {msg.sources.join(" • ")}
                    </div>
                  )}
                </div>

                {msg.role === "user" && (
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-300">
                    <User className="h-3 w-3" />
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#ff6363]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analyzing with nutrition DB...
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Question Chips */}
          <div className="border-t border-white/10/80 bg-[#090a0c]/80 px-3 py-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {STARTER_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(q)}
                  className="shrink-0 rounded-full border border-white/15 bg-[#101114] px-2.5 py-1 text-[10px] font-medium text-zinc-300 transition hover:border-[#ff6363]/60 hover:text-[#ff8585] disabled:opacity-40"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-white/10 bg-[#090a0c] p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask NutriSCAN AI anything..."
              className="flex-1 rounded-xl border border-white/15 bg-[#101114] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#ff6363] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-[#ff6363] to-orange-600 text-black shadow transition hover:from-[#ff6363] hover:to-orange-500 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Bottom-Right Bot Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="group inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#ff6363] via-orange-500 to-amber-600 px-4 py-3 text-sm font-extrabold text-black shadow-2xl shadow-[#ff6363]/35 transition hover:scale-105"
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-black/15">
          {isOpen ? (
            <X className="h-4 w-4 stroke-[2.5]" />
          ) : (
            <MessageCircle className="h-4 w-4 stroke-[2.5]" />
          )}
        </div>
        <span>{isOpen ? "Close Agent" : "NutriSCAN AI"}</span>
      </button>
    </div>
  );
}
