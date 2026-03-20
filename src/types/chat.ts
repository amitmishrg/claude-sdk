export type ToolCallStatus = "running" | "complete" | "error";

export interface ToolCall {
  id: string;
  name: string;
  input?: unknown;
  output?: string;
  status: ToolCallStatus;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls: ToolCall[];
  timestamp: Date;
  isStreaming: boolean;
  error?: string;
}

// SSE event types sent from the API route to the frontend
export type ChatEvent =
  | { type: "session_id"; sessionId: string }
  | { type: "text_delta"; text: string }
  | { type: "tool_start"; id: string; name: string }
  | { type: "tool_input_complete"; id: string; input: unknown }
  | { type: "tool_result"; id: string; output: string }
  | { type: "done" }
  | { type: "error"; message: string };

export interface ChatRequest {
  messages: Array<Pick<ChatMessage, "id" | "role" | "content">>;
  sessionId?: string;
}
