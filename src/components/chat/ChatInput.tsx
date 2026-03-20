"use client";

import {
  useRef,
  useCallback,
  type KeyboardEvent,
  type ChangeEvent,
} from "react";
import { ArrowUpIcon, SquareIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface ChatInputProps {
  onSend: (message: string) => void;
  onAbort: () => void;
  isLoading: boolean;
  disabled?: boolean;
  className?: string;
}

export function ChatInput({ onSend, onAbort, isLoading, disabled, className }: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = useCallback(() => {
    const value = textareaRef.current?.value.trim();
    if (!value || isLoading) return;
    onSend(value);
    if (textareaRef.current) {
      textareaRef.current.value = "";
      textareaRef.current.style.height = "auto";
    }
  }, [isLoading, onSend]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const handleChange = useCallback((e: ChangeEvent<HTMLTextAreaElement>) => {
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
  }, []);

  return (
    <div className={cn("relative", className)}>
      {/* Outer glow ring — only when not loading */}
      <div className={cn(
        "relative rounded-2xl transition-all duration-300",
        "before:absolute before:inset-0 before:rounded-2xl before:opacity-0 before:transition-opacity before:duration-300",
        "focus-within:before:opacity-100",
        "before:shadow-[0_0_0_1px_oklch(0.68_0.22_278/0.4),0_0_20px_oklch(0.68_0.22_278/0.12)]"
      )}>
        <div className="relative flex flex-col rounded-2xl border border-white/8 bg-white/4 backdrop-blur-sm overflow-hidden transition-colors focus-within:border-primary/40">
          <textarea
            ref={textareaRef}
            placeholder="Message Claude…"
            className={cn(
              "min-h-[52px] max-h-[200px] w-full resize-none bg-transparent",
              "px-4 pt-3.5 pb-3 pr-14 text-sm text-foreground placeholder:text-muted-foreground/40",
              "outline-none focus:outline-none",
              "leading-relaxed"
            )}
            rows={1}
            onKeyDown={handleKeyDown}
            onChange={handleChange}
            disabled={disabled}
            aria-label="Message input"
          />

          {/* Bottom bar */}
          <div className="flex items-center justify-between px-3 pb-2.5">
            <p className="text-[10px] text-muted-foreground/30 select-none">
              Shift + Enter for new line
            </p>

            {isLoading ? (
              <button
                type="button"
                onClick={onAbort}
                aria-label="Stop generating"
                className="flex size-7 items-center justify-center rounded-lg bg-foreground/10 text-foreground hover:bg-foreground/15 transition-colors"
              >
                <SquareIcon size={11} className="fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSend}
                disabled={disabled}
                aria-label="Send message"
                className={cn(
                  "flex size-7 items-center justify-center rounded-lg transition-all",
                  "bg-primary text-primary-foreground",
                  "hover:bg-primary/90 hover:shadow-[0_0_12px_oklch(0.68_0.22_278/0.4)]",
                  "active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
                )}
              >
                <ArrowUpIcon size={14} strokeWidth={2.5} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
