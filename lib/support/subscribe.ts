import pb from "@/lib/pocketbase";
import { fetchMessages } from "./messages";
import type { SupportMessage } from "./types";

const POLL_MS = 8000;

export function subscribeToThread(
  threadId: string,
  onMessages: (messages: SupportMessage[]) => void,
): () => void {
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let cancelled = false;

  async function refresh() {
    if (cancelled) return;
    try {
      const msgs = await fetchMessages(threadId);
      onMessages(msgs);
    } catch {
      // bỏ qua khi collection chưa có
    }
  }

  async function setup() {
    void refresh();
    try {
      await pb.collection("support_messages").subscribe("*", (e) => {
        const recordThreadId = String(e.record?.thread_id ?? "");
        if (recordThreadId !== threadId) return;
        void refresh();
      });
    } catch {
      pollTimer = setInterval(() => void refresh(), POLL_MS);
    }
  }

  void setup();

  return () => {
    cancelled = true;
    if (pollTimer) clearInterval(pollTimer);
    void pb.collection("support_messages").unsubscribe("*").catch(() => {});
  };
}

export function subscribeToThreadMeta(
  threadId: string,
  onUpdate: () => void,
): () => void {
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let cancelled = false;

  async function setup() {
    try {
      await pb.collection("support_threads").subscribe(threadId, () => {
        if (!cancelled) onUpdate();
      });
    } catch {
      pollTimer = setInterval(() => {
        if (!cancelled) onUpdate();
      }, POLL_MS);
    }
  }

  void setup();

  return () => {
    cancelled = true;
    if (pollTimer) clearInterval(pollTimer);
    void pb.collection("support_threads").unsubscribe(threadId).catch(() => {});
  };
}
