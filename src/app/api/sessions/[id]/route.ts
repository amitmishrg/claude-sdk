import { getSessionMessages } from "@anthropic-ai/claude-agent-sdk";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const messages = await getSessionMessages(id, { dir: process.cwd() });
    return Response.json(messages);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load session";
    return Response.json({ error: message }, { status: 500 });
  }
}
