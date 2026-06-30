import { getAdminToken, pbAdminRequest } from "@/lib/server/pb-admin";
import { HANDOFF_MESSAGE } from "@/lib/support/ai/routing";

const AI_SENDER_ID = "sportkick-ai";

function buildPreview(body: string): string {
  const trimmed = body.trim();
  if (!trimmed) return "";
  return trimmed.length > 80 ? `${trimmed.slice(0, 77)}...` : trimmed;
}

export async function getThreadServer(
  threadId: string,
): Promise<Record<string, unknown> | null> {
  const auth = await getAdminToken();
  if (!auth.ok) return null;
  const res = await pbAdminRequest(
    auth.token,
    `/api/collections/support_threads/records/${threadId}`,
  );
  if (!res.ok) return null;
  return (await res.json()) as Record<string, unknown>;
}

export async function listMessagesServer(
  threadId: string,
): Promise<Array<Record<string, unknown>>> {
  const auth = await getAdminToken();
  if (!auth.ok) return [];
  const res = await pbAdminRequest(
    auth.token,
    `/api/collections/support_messages/records?perPage=100&sort=id&filter=${encodeURIComponent(`thread_id = "${threadId}"`)}`,
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { items?: Array<Record<string, unknown>> };
  return data.items ?? [];
}

export async function createAiMessageServer(
  threadId: string,
  body: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const thread = await getThreadServer(threadId);
  if (!thread) return { ok: false, error: "thread not found" };

  const createRes = await pbAdminRequest(
    auth.token,
    "/api/collections/support_messages/records",
    {
      method: "POST",
      body: JSON.stringify({
        thread_id: threadId,
        sender_role: "ai",
        sender_user_id: AI_SENDER_ID,
        body,
        sent_at: new Date().toISOString(),
      }),
    },
  );
  if (!createRes.ok) {
    return { ok: false, error: "cannot create ai message" };
  }

  const now = new Date().toISOString();
  const unreadCustomer = Number(thread.unread_by_customer) || 0;
  await pbAdminRequest(auth.token, `/api/collections/support_threads/records/${threadId}`, {
    method: "PATCH",
    body: JSON.stringify({
      last_message_at: now,
      last_message_preview: buildPreview(body),
      unread_by_customer: unreadCustomer + 1,
    }),
  });

  return { ok: true };
}

export async function escalateThreadServer(
  threadId: string,
  options?: { handoffMessage?: boolean; handoffBody?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const thread = await getThreadServer(threadId);
  if (!thread) return { ok: false, error: "thread not found" };
  if (thread.escalated_to_human === true) return { ok: true };

  const now = new Date().toISOString();
  const unreadAdmin = Number(thread.unread_by_admin) || 0;

  const handoffText = options?.handoffBody?.trim() || HANDOFF_MESSAGE;

  const patchRes = await pbAdminRequest(
    auth.token,
    `/api/collections/support_threads/records/${threadId}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        escalated_to_human: true,
        escalated_at: now,
        unread_by_admin: unreadAdmin + 1,
        last_message_at: now,
        last_message_preview: options?.handoffMessage
          ? buildPreview(handoffText)
          : thread.last_message_preview,
      }),
    },
  );
  if (!patchRes.ok) return { ok: false, error: "cannot escalate thread" };

  if (options?.handoffMessage !== false) {
    await pbAdminRequest(auth.token, "/api/collections/support_messages/records", {
      method: "POST",
      body: JSON.stringify({
        thread_id: threadId,
        sender_role: "ai",
        sender_user_id: AI_SENDER_ID,
        body: handoffText,
        sent_at: new Date().toISOString(),
      }),
    });
  }

  return { ok: true };
}
