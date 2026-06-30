import pb from "@/lib/pocketbase";

export type AiReplyResult =
  | { ok: true; replied?: boolean; escalated?: boolean; skipped?: boolean; reason?: string }
  | { ok: false; error: string; detail?: string; status: number };

export async function requestAiReply(
  threadId: string,
  lastMessage: string,
): Promise<AiReplyResult> {
  if (!pb.authStore.isValid || !pb.authStore.token) {
    return { ok: false, error: "unauthorized", status: 401 };
  }
  const res = await fetch("/api/support/ai-reply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: pb.authStore.token,
    },
    body: JSON.stringify({ threadId, lastMessage }),
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // ignore
  }
  if (!res.ok) {
    return {
      ok: false,
      error: String(data.error ?? "ai_reply_failed"),
      detail: data.detail ? String(data.detail) : undefined,
      status: res.status,
    };
  }
  return data as AiReplyResult & { ok: true };
}

export async function requestEscalate(threadId: string) {
  if (!pb.authStore.isValid || !pb.authStore.token) return false;
  const res = await fetch("/api/support/escalate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: pb.authStore.token,
    },
    body: JSON.stringify({ threadId }),
  });
  return res.ok;
}

export async function requestClearThread(threadId: string): Promise<boolean> {
  if (!pb.authStore.isValid || !pb.authStore.token) return false;
  const res = await fetch("/api/support/clear-thread", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: pb.authStore.token,
    },
    body: JSON.stringify({ threadId }),
  });
  if (!res.ok) return false;
  window.dispatchEvent(new Event("sportkick:support-changed"));
  return true;
}
