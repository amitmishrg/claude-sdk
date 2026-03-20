"use client";

import { useState } from "react";
import { CopyIcon, CheckIcon, RefreshCwIcon, AlertCircleIcon } from "lucide-react";

import {
  Message,
  MessageContent,
  MessageActions,
  MessageAction,
  MessageResponse,
} from "@/components/ai-elements/message";
import { ThinkingIndicator } from "./ThinkingIndicator";
import { ToolCallCard } from "./ToolCallCard";
import type { ChatMessage as ChatMessageType } from "@/types/chat";
import { cn } from "@/lib/utils";

interface ChatMessageProps {
  message: ChatMessageType;
  onRetry?: () => void;
}

function ClaudeAvatar() {
  return (
    <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/30 to-primary/10 ring-1 ring-primary/25 shadow-[0_0_10px_oklch(0.68_0.22_278/0.15)]">
      <svg viewBox="0 0 24 24" fill="none" className="size-4 text-primary" aria-hidden>
        <path
          d="M8.5 15.5 12 7l3.5 8.5M10 13h4"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function ChatMessage({ message, onRetry }: ChatMessageProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const timestamp = message.timestamp.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  // ── User message ────────────────────────────────────────────
  if (message.role === "user") {
    return (
      <div className="flex justify-end gap-2 group">
        <div className="flex flex-col items-end gap-1 max-w-[80%]">
          <div className="rounded-2xl rounded-tr-sm bg-gradient-to-br from-primary/25 to-primary/15 px-4 py-2.5 text-sm text-foreground ring-1 ring-primary/20 shadow-sm">
            <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
          </div>
          <span className="text-[10px] text-muted-foreground/40 opacity-0 group-hover:opacity-100 transition-opacity pr-1">
            {timestamp}
          </span>
        </div>
      </div>
    );
  }

  // ── Assistant message ────────────────────────────────────────
  const hasContent = message.content.length > 0;
  const hasTools = message.toolCalls.length > 0;
  const isOnlyThinking = message.isStreaming && !hasContent && !hasTools;

  return (
    <div className="flex gap-3 group">
      {/* Avatar */}
      <div className="shrink-0 mt-0.5">
        <ClaudeAvatar />
      </div>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {/* Tool calls */}
        {hasTools && (
          <div className="flex flex-col gap-2 mb-2">
            {message.toolCalls.map((tool) => (
              <ToolCallCard key={tool.id} tool={tool} />
            ))}
          </div>
        )}

        {/* Thinking animation */}
        {isOnlyThinking && <ThinkingIndicator />}

        {/* Streamed / complete text */}
        {hasContent && (
          <div className="text-sm leading-relaxed text-foreground/90">
            <MessageResponse isAnimating={message.isStreaming}>
              {message.content}
            </MessageResponse>
          </div>
        )}

        {/* Error */}
        {message.error && (
          <div className={cn(
            "flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-sm text-destructive",
            hasContent && "mt-1"
          )}>
            <AlertCircleIcon size={14} className="mt-0.5 shrink-0" />
            <span className="text-sm leading-relaxed">{message.error}</span>
          </div>
        )}

        {/* Actions */}
        {!message.isStreaming && (
          <div className="flex items-center gap-0.5 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            {hasContent && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/6 transition-colors"
                title={copied ? "Copied!" : "Copy"}
              >
                {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
              </button>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/6 transition-colors"
                title="Retry"
              >
                <RefreshCwIcon size={12} />
              </button>
            )}
            <span className="ml-1 text-[10px] text-muted-foreground/40">{timestamp}</span>
          </div>
        )}
      </div>
    </div>
  );
}
