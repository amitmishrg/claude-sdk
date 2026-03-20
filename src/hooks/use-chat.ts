"use client";

import { useCallback, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";

import { readSSEStream } from "@/lib/sse";
import type { ChatMessage, ToolCall } from "@/types/chat";

interface UseChatOptions {
  onError?: (error: string) => void;
}

// ---------------------------------------------------------------------------
// Transform raw SDK SessionMessages into our ChatMessage format.
// Synthetic user messages (tool results) are merged back into the preceding
// assistant message's toolCalls rather than shown as separate messages.
// ---------------------------------------------------------------------------
function transformSessionMessages(rawMessages: unknown[]): ChatMessage[] {
  const result: ChatMessage[] = [];

  for (const raw of rawMessages) {
    const msg = raw as {
      type: "user" | "assistant";
      uuid: string;
      message: {
        content:
          | string
          | Array<{
              type: string;
              text?: string;
              id?: string;
              name?: string;
              input?: unknown;
              tool_use_id?: string;
              content?: unknown;
            }>;
      };
    };

    if (msg.type === "user") {
      const content = msg.message?.content;
      const blocks = Array.isArray(content) ? content : [];

      // Synthetic message — contains tool results
      const isToolResult = blocks.some((b) => b.type === "tool_result");
      if (isToolResult) {
        const prevAssistant = [...result]
          .reverse()
          .find((m) => m.role === "assistant");
        if (prevAssistant) {
          for (const block of blocks) {
            if (block.type === "tool_result" && block.tool_use_id) {
              const raw = block.content;
              const output = Array.isArray(raw)
                ? raw
                    .map((b: { type: string; text?: string }) =>
                      b.type === "text" ? (b.text ?? "") : JSON.stringify(b)
                    )
                    .join("")
                : typeof raw === "string"
                  ? raw
                  : JSON.stringify(raw ?? "");
              prevAssistant.toolCalls = prevAssistant.toolCalls.map((t) =>
                t.id === block.tool_use_id
                  ? { ...t, output, status: "complete" }
                  : t
              );
            }
          }
        }
        continue;
      }

      // Real user message
      const text =
        typeof content === "string"
          ? content
          : blocks
              .filter((b) => b.type === "text")
              .map((b) => b.text ?? "")
              .join("");

      if (!text.trim()) continue;

      result.push({
        id: msg.uuid,
        role: "user",
        content: text,
        toolCalls: [],
        timestamp: new Date(),
        isStreaming: false,
      });
    } else if (msg.type === "assistant") {
      const content = Array.isArray(msg.message?.content)
        ? msg.message.content
        : [];

      let text = "";
      const toolCalls: ToolCall[] = [];

      for (const block of content) {
        if (block.type === "text" && block.text) {
          text += block.text;
        } else if (block.type === "tool_use" && block.id && block.name) {
          toolCalls.push({
            id: block.id,
            name: block.name,
            input: block.input ?? {},
            // Will be updated to "complete" when the tool_result is processed
            status: "running",
          });
        }
      }

      if (!text.trim() && toolCalls.length === 0) continue;

      result.push({
        id: msg.uuid,
        role: "assistant",
        content: text,
        toolCalls,
        timestamp: new Date(),
        isStreaming: false,
      });
    }
  }

  return result;
}

// ---------------------------------------------------------------------------

export function useChat({ onError }: UseChatOptions = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingSession, setIsLoadingSession] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const abortControllerRef = useRef<AbortController | null>(null);

  const updateMessage = useCallback(
    (id: string, updater: (msg: ChatMessage) => ChatMessage) => {
      setMessages((prev) => prev.map((m) => (m.id === id ? updater(m) : m)));
    },
    []
  );

  // ---------------------------------------------------------------------------
  // Load a past session's messages and switch to it
  // ---------------------------------------------------------------------------
  const loadSession = useCallback(
    async (id: string) => {
      if (isLoading) return;
      setIsLoadingSession(true);
      try {
        const res = await fetch(`/api/sessions/${id}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw: unknown[] = await res.json();
        const transformed = transformSessionMessages(raw);
        setMessages(transformed);
        setSessionId(id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load session";
        onError?.(msg);
      } finally {
        setIsLoadingSession(false);
      }
    },
    [isLoading, onError]
  );

  // ---------------------------------------------------------------------------
  // Send a new message
  // ---------------------------------------------------------------------------
  const sendMessage = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed || isLoading) return;

      const userMessage: ChatMessage = {
        id: uuidv4(),
        role: "user",
        content: trimmed,
        toolCalls: [],
        timestamp: new Date(),
        isStreaming: false,
      };

      const assistantId = uuidv4();
      const assistantMessage: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        toolCalls: [],
        timestamp: new Date(),
        isStreaming: true,
      };

      let currentMessages: ChatMessage[] = [];
      setMessages((prev) => {
        currentMessages = prev;
        return [...prev, userMessage, assistantMessage];
      });

      setIsLoading(true);
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [...currentMessages, userMessage].map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
            })),
            sessionId,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errorText = await response
            .text()
            .catch(() => response.statusText);
          throw new Error(`API error ${response.status}: ${errorText}`);
        }

        if (!response.body) throw new Error("Response has no body");

        for await (const event of readSSEStream(
          response.body,
          controller.signal
        )) {
          switch (event.type) {
            case "session_id":
              setSessionId(event.sessionId);
              break;

            case "text_delta":
              updateMessage(assistantId, (msg) => ({
                ...msg,
                content: msg.content + event.text,
              }));
              break;

            case "tool_start":
              updateMessage(assistantId, (msg) => ({
                ...msg,
                toolCalls: [
                  ...msg.toolCalls,
                  {
                    id: event.id,
                    name: event.name,
                    status: "running",
                  } satisfies ToolCall,
                ],
              }));
              break;

            case "tool_input_complete":
              updateMessage(assistantId, (msg) => ({
                ...msg,
                toolCalls: msg.toolCalls.map((t) =>
                  t.id === event.id ? { ...t, input: event.input } : t
                ),
              }));
              break;

            case "tool_result":
              updateMessage(assistantId, (msg) => ({
                ...msg,
                toolCalls: msg.toolCalls.map((t) =>
                  t.id === event.id
                    ? { ...t, output: event.output, status: "complete" }
                    : t
                ),
              }));
              break;

            case "done":
              updateMessage(assistantId, (msg) => ({
                ...msg,
                isStreaming: false,
              }));
              break;

            case "error":
              updateMessage(assistantId, (msg) => ({
                ...msg,
                isStreaming: false,
                error: event.message,
              }));
              onError?.(event.message);
              break;
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          updateMessage(assistantId, (msg) => ({ ...msg, isStreaming: false }));
        } else {
          const msg = err instanceof Error ? err.message : "An error occurred";
          updateMessage(assistantId, (msg_) => ({
            ...msg_,
            isStreaming: false,
            error: msg,
          }));
          onError?.(msg);
        }
      } finally {
        setIsLoading(false);
        abortControllerRef.current = null;
      }
    },
    [isLoading, sessionId, onError, updateMessage]
  );

  const abort = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const retry = useCallback(
    (assistantMessageId: string) => {
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === assistantMessageId);
        if (idx === -1) return prev;
        const userMsg = prev
          .slice(0, idx)
          .reverse()
          .find((m) => m.role === "user");
        if (!userMsg) return prev;
        const userIdx = prev.findIndex((m) => m.id === userMsg.id);
        return prev.slice(0, userIdx);
      });
      setTimeout(() => {
        const userMsg = messages
          .slice()
          .reverse()
          .find((m) => m.role === "user");
        if (userMsg) sendMessage(userMsg.content);
      }, 0);
    },
    [messages, sendMessage]
  );

  const newChat = useCallback(() => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setSessionId(undefined);
  }, []);

  return {
    messages,
    isLoading,
    isLoadingSession,
    sessionId,
    sendMessage,
    abort,
    retry,
    newChat,
    loadSession,
  };
}
