import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import {
  listConversations,
  listThreadMessages,
  sendMessage,
} from "@/lib/db/repositories/messages.repository";
import { getRequestId, handleApiError } from "@/lib/http/errors";
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import {
  idParamSchema,
  parseOrThrow,
  sendMessageSchema,
} from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`messages:read:${actor.userId}`, RATE_LIMIT_PRESETS.readPerIp);

    const { searchParams } = new URL(req.url);
    const peerIdParam = searchParams.get("peerId");

    if (peerIdParam) {
      const peerId = parseOrThrow(idParamSchema, peerIdParam);
      const thread = await listThreadMessages(actor.userId, peerId);
      return NextResponse.json(thread, {
        status: 200,
        headers: { "x-request-id": requestId },
      });
    }

    const conversations = await listConversations(actor.userId);
    return NextResponse.json(
      { conversations },
      { status: 200, headers: { "x-request-id": requestId } }
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(req: NextRequest) {
  const requestId = getRequestId(req);
  try {
    const actor = await requireAuth();
    enforceRateLimit(`messages:write:${actor.userId}`, RATE_LIMIT_PRESETS.writePerUser);

    const body = await req.json();
    const input = parseOrThrow(sendMessageSchema, body);
    const message = await sendMessage(actor, input.recipientId, input.body);

    return NextResponse.json(message, {
      status: 201,
      headers: { "x-request-id": requestId },
    });
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
