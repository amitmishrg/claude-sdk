import { query } from "@anthropic-ai/claude-agent-sdk";
import type { NextRequest } from "next/server";

import { encodeSSE } from "@/lib/sse";
import type { ChatEvent, ChatRequest } from "@/types/chat";

// Force Node.js runtime — Edge cannot spawn child processes
export const runtime = "nodejs";

const ALLOWED_TOOLS = [
  "Bash",
  "Read",
  "Write",
  "Edit",
  "MultiEdit",
  "Glob",
  "Grep",
  "LS",
  "TodoRead",
  "TodoWrite",
];

export async function POST(request: NextRequest) {
  let body: ChatRequest;

  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { messages, sessionId } = body;

  const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUserMessage) {
    return new Response(JSON.stringify({ error: "No user message found" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const abortController = new AbortController();

  // Mirror client disconnect → SDK abort
  request.signal.addEventListener("abort", () => abortController.abort(), {
    once: true,
  });

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();

      const send = (event: ChatEvent) => {
        try {
          controller.enqueue(encoder.encode(encodeSSE(event)));
        } catch {
          // Controller already closed (client disconnected)
        }
      };

      try {
        const agentQuery = query({
          prompt: lastUserMessage.content,
          options: {
            abortController,
            includePartialMessages: true,
            permissionMode: "bypassPermissions",
            allowedTools: ALLOWED_TOOLS,
            cwd: process.cwd(),
            ...(sessionId ? { resume: sessionId } : {}),
          },
        });

        // Index → content block type for the current assistant turn
        const blockTypes: Map<number, string> = new Map();
        // Index → accumulated tool info for in-progress tool_use blocks
        const pendingTools: Map<
          number,
          { id: string; name: string; inputJson: string }
        > = new Map();

        for await (const message of agentQuery) {
          if (abortController.signal.aborted) break;

          if (message.type === "system" && message.subtype === "init") {
            send({ type: "session_id", sessionId: message.session_id });
            continue;
          }

          if (message.type === "stream_event") {
            const evt = message.event;

            if (evt.type === "content_block_start") {
              const block = evt.content_block as {
                type: string;
                id?: string;
                name?: string;
              };
              blockTypes.set(evt.index, block.type);

              if (block.type === "tool_use" && block.id && block.name) {
                pendingTools.set(evt.index, {
                  id: block.id,
                  name: block.name,
                  inputJson: "",
                });
                send({ type: "tool_start", id: block.id, name: block.name });
              }
            } else if (evt.type === "content_block_delta") {
              const delta = evt.delta as {
                type: string;
                text?: string;
                partial_json?: string;
              };

              if (delta.type === "text_delta" && delta.text) {
                send({ type: "text_delta", text: delta.text });
              } else if (
                delta.type === "input_json_delta" &&
                delta.partial_json
              ) {
                const pending = pendingTools.get(evt.index);
                if (pending) {
                  pending.inputJson += delta.partial_json;
                }
              }
            } else if (evt.type === "content_block_stop") {
              const pending = pendingTools.get(evt.index);
              if (pending) {
                let input: unknown = {};
                try {
                  input = JSON.parse(pending.inputJson || "{}");
                } catch {
                  input = { raw: pending.inputJson };
                }
                send({ type: "tool_input_complete", id: pending.id, input });
                pendingTools.delete(evt.index);
              }
              blockTypes.delete(evt.index);
            }

            continue;
          }

          // Synthetic user messages carry tool results
          if (message.type === "user" && message.isSynthetic) {
            const content = (
              message.message as { content?: unknown }
            )?.content;
            if (Array.isArray(content)) {
              for (const block of content as Array<{
                type: string;
                tool_use_id?: string;
                content?: unknown;
              }>) {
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
                  send({
                    type: "tool_result",
                    id: block.tool_use_id,
                    output,
                  });
                }
              }
            }
            continue;
          }

          if (message.type === "result") {
            send({ type: "done" });
          }
        }

        // Ensure done is always sent
        if (!abortController.signal.aborted) {
          send({ type: "done" });
        }
      } catch (error: unknown) {
        if (!abortController.signal.aborted) {
          const msg =
            error instanceof Error
              ? error.message
              : "An unexpected error occurred";
          send({ type: "error", message: msg });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
