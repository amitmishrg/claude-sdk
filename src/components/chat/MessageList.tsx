"use client";

import { useEffect, useRef } from "react";
import {
  TerminalIcon,
  SearchIcon,
  FolderOpenIcon,
  ZapIcon,
} from "lucide-react";

import { ChatMessage } from "./ChatMessage";
import type { ChatMessage as ChatMessageType } from "@/types/chat";
import { cn } from "@/lib/utils";

interface MessageListProps {
  messages: ChatMessageType[];
  onRetry?: (messageId: string) => void;
  onSendSuggested?: (prompt: string) => void;
  className?: string;
}

const CAPABILITIES = [
  {
    icon: FolderOpenIcon,
    label: "Read & analyze",
    prompt: "Explain the project structure",
    color: "text-violet-400",
    bg: "bg-violet-500/10",
    border: "border-violet-500/20",
  },
  {
    icon: TerminalIcon,
    label: "Run commands",
    prompt: "List all TypeScript files in this project",
    color: "text-sky-400",
    bg: "bg-sky-500/10",
    border: "border-sky-500/20",
  },
  {
    icon: SearchIcon,
    label: "Search code",
    prompt: "Search for all API routes in this codebase",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
  },
  {
    icon: ZapIcon,
    label: "Quick answer",
    prompt: "What does the package.json contain?",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
  },
];

function WelcomeScreen({ onSend }: { onSend?: (p: string) => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 pb-8 select-none">
      {/* Glow orb */}
      <div className="relative mb-8">
        <div className="absolute inset-0 rounded-full bg-primary/20 blur-3xl scale-150 opacity-60 animate-pulse" />
        <div className="relative flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 ring-1 ring-primary/30 shadow-[0_0_32px_oklch(0.68_0.22_278/0.2)]">
          <svg viewBox="0 0 24 24" fill="none" className="size-8 text-primary" aria-hidden>
            <path
              d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2Z"
              fill="currentColor"
              fillOpacity="0.15"
            />
            <path
              d="M8.5 15.5 12 7l3.5 8.5M10 13h4"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {/* Heading */}
      <h2 className="text-2xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-br from-foreground via-foreground/90 to-muted-foreground mb-2">
        What can I help with?
      </h2>
      <p className="text-sm text-muted-foreground mb-10 text-center max-w-xs leading-relaxed">
        Powered by Claude Agent SDK — reads files, runs tools, searches code and more.
      </p>

      {/* Capability cards */}
      <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
        {CAPABILITIES.map(({ icon: Icon, label, prompt, color, bg, border }) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onSend?.(prompt)}
            className={cn(
              "flex flex-col gap-2.5 rounded-xl border p-4 text-left transition-all",
              "hover:scale-[1.02] hover:shadow-lg active:scale-[0.98]",
              bg, border,
              "hover:brightness-125"
            )}
          >
            <div className={cn("flex size-7 items-center justify-center rounded-lg bg-background/50", color)}>
              <Icon size={14} />
            </div>
            <p className="text-xs font-medium text-foreground/80 leading-snug">{label}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function MessageList({ messages, onRetry, onSendSuggested, className }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (isNearBottom) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  });

  if (messages.length === 0) {
    return (
      <div className={cn("flex flex-col", className)}>
        <WelcomeScreen onSend={onSendSuggested} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn("flex flex-col overflow-y-auto", className)}
    >
      <div className="flex flex-col gap-5 px-4 py-6 max-w-3xl mx-auto w-full">
        {messages.map((message) => (
          <ChatMessage
            key={message.id}
            message={message}
            onRetry={
              message.role === "assistant" && onRetry
                ? () => onRetry(message.id)
                : undefined
            }
          />
        ))}
      </div>
      <div ref={bottomRef} className="shrink-0 h-4" />
    </div>
  );
}
