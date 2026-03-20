"use client";

import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PanelLeftIcon } from "lucide-react";

import { useChat } from "@/hooks/use-chat";
import { MessageList } from "@/components/chat/MessageList";
import { ChatInput } from "@/components/chat/ChatInput";
import { SessionSidebar } from "@/components/chat/SessionSidebar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function ChatPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const {
    messages,
    isLoading,
    isLoadingSession,
    sessionId,
    sendMessage,
    abort,
    retry,
    newChat,
    loadSession,
  } = useChat({ onError: (err) => console.error("[Chat error]", err) });

  // Load session from URL on first mount
  const initialised = useRef(false);
  useEffect(() => {
    if (initialised.current) return;
    initialised.current = true;
    const paramId = searchParams.get("session");
    if (paramId) loadSession(paramId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync sessionId → URL
  useEffect(() => {
    if (sessionId && searchParams.get("session") !== sessionId) {
      router.replace(`/?session=${sessionId}`, { scroll: false });
    }
  }, [sessionId, searchParams, router]);

  const handleRetry = useCallback((id: string) => retry(id), [retry]);

  const handleSelectSession = useCallback(
    (id: string) => {
      if (id === sessionId) return;
      router.replace(`/?session=${id}`, { scroll: false });
      loadSession(id);
    },
    [sessionId, router, loadSession]
  );

  const handleNewChat = useCallback(() => {
    newChat();
    router.replace("/", { scroll: false });
  }, [newChat, router]);

  return (
    <div className="flex h-dvh overflow-hidden" style={{ background: "oklch(0.09 0.018 265)" }}>

      {/* ── Sidebar ───────────────────────────────────────────── */}
      <div className={cn(
        "shrink-0 transition-[width] duration-200 overflow-hidden",
        sidebarOpen ? "w-60" : "w-0"
      )}>
        <SessionSidebar
          activeSessionId={sessionId}
          onSelectSession={handleSelectSession}
          onNewChat={handleNewChat}
          watchKey={sessionId}
        />
      </div>

      {/* ── Main area ─────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col min-w-0">

        {/* Header */}
        <header className="flex shrink-0 items-center gap-1.5 border-b border-white/6 px-3 py-2.5 backdrop-blur-sm bg-background/50">
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground/60 hover:text-foreground hover:bg-white/6 shrink-0"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
          >
            <PanelLeftIcon size={14} />
          </Button>

          {sessionId && (
            <span className="ml-1 text-[10px] text-muted-foreground/40 font-mono truncate">
              {sessionId.slice(0, 8)}…
            </span>
          )}
        </header>

        {/* Messages */}
        {isLoadingSession ? (
          <div className="flex flex-1 items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="size-7 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
              <p className="text-sm text-muted-foreground/60">Loading session…</p>
            </div>
          </div>
        ) : (
          <MessageList
            messages={messages}
            onRetry={handleRetry}
            onSendSuggested={sendMessage}
            className="flex-1 min-h-0"
          />
        )}

        {/* Input */}
        <div className="shrink-0 px-4 pb-5 pt-2 max-w-3xl mx-auto w-full">
          <ChatInput
            onSend={sendMessage}
            onAbort={abort}
            isLoading={isLoading}
          />
          <p className="text-center text-[10px] text-muted-foreground/25 mt-2.5">
            Claude can make mistakes. Always verify important information.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense>
      <ChatPageContent />
    </Suspense>
  );
}
