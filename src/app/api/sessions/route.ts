import { listSessions } from "@anthropic-ai/claude-agent-sdk";

export const runtime = "nodejs";

export async function GET() {
  try {
    const sessions = await listSessions({ dir: process.cwd() });
    return Response.json(sessions);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to list sessions";
    return Response.json({ error: message }, { status: 500 });
  }
}
