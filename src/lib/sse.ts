import type { ChatEvent } from "@/types/chat";

/**
 * Encodes a ChatEvent as an SSE data line.
 */
export function encodeSSE(event: ChatEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/**
 * Parses an SSE data line and returns the parsed ChatEvent, or null if invalid.
 */
export function parseSSELine(line: string): ChatEvent | null {
  if (!line.startsWith("data: ")) return null;
  try {
    return JSON.parse(line.slice(6)) as ChatEvent;
  } catch {
    return null;
  }
}

/**
 * Reads a ReadableStream of SSE text and yields parsed ChatEvents.
 */
export async function* readSSEStream(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal
): AsyncGenerator<ChatEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      if (signal?.aborted) break;

      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const event = parseSSELine(line);
        if (event) yield event;
      }
    }
  } finally {
    reader.releaseLock();
  }
}
