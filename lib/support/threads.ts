import pb from "@/lib/pocketbase";
import { ClientResponseError, type RecordModel } from "pocketbase";
import { normalizeSupportTimestamp } from "./date";
import type { SupportThread } from "./types";

export function mapThread(r: RecordModel): SupportThread {
  return {
    id: r.id,
    userId: String(r.user_id ?? ""),
    customerName: String(r.customer_name ?? "Khách hàng"),
    customerEmail: String(r.customer_email ?? ""),
    lastMessageAt: (r.last_message_at as string) || null,
    lastMessagePreview: String(r.last_message_preview ?? ""),
    unreadByAdmin: Number(r.unread_by_admin) || 0,
    unreadByCustomer: Number(r.unread_by_customer) || 0,
    escalatedToHuman: Boolean(r.escalated_to_human),
    escalatedAt: (r.escalated_at as string) || null,
    createdAt: normalizeSupportTimestamp(r.created),
  };
}

export function isSupportCollectionMissing(err: unknown): boolean {
  if (!(err instanceof ClientResponseError)) return false;
  if (err.status === 404) return true;
  return err.message.includes("Missing or invalid collection context");
}

async function fetchUserSnapshot(userId: string): Promise<{ name: string; email: string }> {
  try {
    const user = await pb.collection("users").getOne(userId);
    return {
      name: String(user.name ?? user.email ?? "Khách hàng"),
      email: String(user.email ?? ""),
    };
  } catch {
    return { name: "Khách hàng", email: "" };
  }
}

export async function getThreadForUser(userId: string): Promise<SupportThread | null> {
  try {
    const res = await pb.collection("support_threads").getList(1, 1, {
      filter: `user_id = "${userId.replace(/"/g, "")}"`,
    });
    const item = res.items[0];
    return item ? mapThread(item) : null;
  } catch {
    return null;
  }
}

export async function getOrCreateThread(userId: string): Promise<SupportThread> {
  const existing = await getThreadForUser(userId);
  if (existing) return existing;

  const { name, email } = await fetchUserSnapshot(userId);
  const created = await pb.collection("support_threads").create({
    user_id: userId,
    customer_name: name,
    customer_email: email,
    last_message_preview: "",
    unread_by_admin: 0,
    unread_by_customer: 0,
  });
  return mapThread(created);
}

export async function getOrCreateThreadForCurrentUser(): Promise<SupportThread | null> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return null;
  return getOrCreateThread(pb.authStore.record.id);
}

export async function listThreadsForAdmin(search?: string): Promise<SupportThread[]> {
  const q = search?.trim().replace(/"/g, "");
  const filter = q
    ? `(customer_name ~ "${q}" || customer_email ~ "${q}")`
    : "";
  const res = await pb.collection("support_threads").getFullList(
    filter ? { filter } : {},
  );
  const threads = res.map(mapThread);
  threads.sort((a, b) => {
    if (a.escalatedToHuman !== b.escalatedToHuman) {
      return a.escalatedToHuman ? -1 : 1;
    }
    const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
    const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
    if (bTime !== aTime) return bTime - aTime;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
  return threads;
}

export async function fetchAdminUnreadThreadCount(): Promise<number> {
  try {
    const res = await pb.collection("support_threads").getFullList({
      filter: "unread_by_admin > 0",
      fields: "id",
    });
    return res.length;
  } catch {
    return 0;
  }
}

export async function fetchCustomerUnreadCount(): Promise<number> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return 0;
  const thread = await getThreadForUser(pb.authStore.record.id);
  return thread?.unreadByCustomer ?? 0;
}

export async function refreshThread(threadId: string): Promise<SupportThread | null> {
  try {
    const r = await pb.collection("support_threads").getOne(threadId);
    return mapThread(r);
  } catch {
    return null;
  }
}

export async function markThreadRead(
  threadId: string,
  asRole: "customer" | "admin",
): Promise<void> {
  const patch =
    asRole === "customer"
      ? { unread_by_customer: 0 }
      : { unread_by_admin: 0 };
  await pb.collection("support_threads").update(threadId, patch);
  window.dispatchEvent(new Event("sportkick:support-changed"));
}
