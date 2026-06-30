import { NextResponse } from "next/server";
import { buildSupportContext } from "@/lib/support/ai/context";
import {
  parseAiResponse,
  shouldForceEscalate,
  shouldRouteToAi,
  NO_AI_TRIGGER_MESSAGE,
} from "@/lib/support/ai/routing";
import { generateSupportReply } from "@/lib/support/ai/generate";
import { mapMessage } from "@/lib/support/messages";
import {
  createAiMessageServer,
  escalateThreadServer,
  getThreadServer,
  listMessagesServer,
} from "@/lib/server/support-admin";
import { getUserIdFromAuthHeader } from "@/lib/server/support-auth";
import type { RecordModel } from "pocketbase";

const rateMap = new Map<string, number[]>();
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const hits = (rateMap.get(userId) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_LIMIT) return false;
  hits.push(now);
  rateMap.set(userId, hits);
  return true;
}

export async function POST(req: Request) {
  const userId = await getUserIdFromAuthHeader(req);
  if (!userId) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let payload: { threadId?: string; lastMessage?: string };
  try {
    payload = (await req.json()) as typeof payload;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }

  const threadId = payload.threadId?.trim();
  const lastMessage = payload.lastMessage?.trim() ?? "";
  if (!threadId) {
    return NextResponse.json({ ok: false, error: "missing threadId" }, { status: 400 });
  }

  if (!checkRateLimit(userId)) {
    await escalateThreadServer(threadId);
    return NextResponse.json({ ok: true, escalated: true, reason: "rate_limit" });
  }

  const thread = await getThreadServer(threadId);
  if (!thread) {
    return NextResponse.json({ ok: false, error: "thread not found" }, { status: 404 });
  }
  if (String(thread.user_id) !== userId) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  if (thread.escalated_to_human === true) {
    return NextResponse.json({ ok: true, skipped: true, reason: "already_escalated" });
  }

  if (lastMessage && shouldForceEscalate(lastMessage)) {
    await escalateThreadServer(threadId);
    return NextResponse.json({ ok: true, escalated: true, reason: "force_escalate" });
  }

  if (lastMessage && !shouldRouteToAi(lastMessage)) {
    await escalateThreadServer(threadId, {
      handoffMessage: true,
      handoffBody: NO_AI_TRIGGER_MESSAGE,
    });
    return NextResponse.json({ ok: true, escalated: true, reason: "no_ai_trigger" });
  }

  const rawMessages = await listMessagesServer(threadId);
  const history = rawMessages.map((r) => mapMessage(r as RecordModel));
  const contextBlock = await buildSupportContext(userId, lastMessage, history);

  const ai = await generateSupportReply(contextBlock, lastMessage || "Xin chào");
  if (!ai.ok) {
    let errorCode = "ai_temporarily_unavailable";
    if (ai.error === "ai_quota_exceeded") errorCode = "ai_quota_exceeded";
    else if (ai.kind === "config") errorCode = "ai_not_configured";
    return NextResponse.json(
      {
        ok: false,
        error: errorCode,
        detail: ai.error,
        provider: ai.provider,
      },
      { status: ai.kind === "config" ? 503 : 503 },
    );
  }

  const replyText = parseAiResponse(ai.text).body || ai.text;
  if (!replyText.trim()) {
    const fallback =
      "Mình chưa đủ thông tin để xác nhận chính xác. Bạn thử xem lại tên sản phẩm trên web, hoặc nhắn **nhân viên** nếu cần hỗ trợ chi tiết hơn nhé.";
    const created = await createAiMessageServer(threadId, fallback);
    if (!created.ok) {
      return NextResponse.json({ ok: false, error: created.error }, { status: 503 });
    }
    return NextResponse.json({ ok: true, replied: true, reason: "ai_soft_fallback" });
  }

  const created = await createAiMessageServer(threadId, replyText.trim());
  if (!created.ok) {
    return NextResponse.json({ ok: false, error: created.error }, { status: 503 });
  }

  return NextResponse.json({ ok: true, replied: true });
}
