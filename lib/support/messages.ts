import pb from "@/lib/pocketbase";
import type { RecordModel } from "pocketbase";
import { normalizeSupportTimestamp } from "./date";
import {
  SUPPORT_IMAGE_TYPES,
  SUPPORT_MAX_BODY,
  SUPPORT_MAX_IMAGE_BYTES,
  type SupportMessage,
  type SupportSenderRole,
} from "./types";
import { mapThread } from "./threads";

function resolveThreadId(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (raw && typeof raw === "object" && "id" in raw) {
    return String((raw as { id: string }).id);
  }
  return "";
}

function resolveSenderRole(raw: unknown): SupportSenderRole {
  if (raw === "admin" || raw === "ai" || raw === "customer") return raw;
  return "customer";
}

function readMessageTimestamp(r: RecordModel): string {
  const record = r as Record<string, unknown>;
  return normalizeSupportTimestamp(record.sent_at ?? record.created ?? record.updated);
}

export function mapMessage(r: RecordModel): SupportMessage {
  const imageName = r.image as string | undefined;
  return {
    id: r.id,
    threadId: resolveThreadId(r.thread_id),
    senderRole: resolveSenderRole(r.sender_role),
    senderUserId: String(r.sender_user_id ?? ""),
    body: String(r.body ?? "").trim(),
    imageUrl: imageName ? pb.files.getURL(r, imageName) : null,
    createdAt: readMessageTimestamp(r),
  };
}

export function validateSupportImage(file: File): string | null {
  if (!SUPPORT_IMAGE_TYPES.has(file.type)) {
    return "Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP";
  }
  if (file.size > SUPPORT_MAX_IMAGE_BYTES) {
    return "Ảnh tối đa 3MB";
  }
  return null;
}

function buildPreview(body: string, hasImage: boolean): string {
  const trimmed = body.trim();
  if (trimmed) {
    return trimmed.length > 80 ? `${trimmed.slice(0, 77)}...` : trimmed;
  }
  if (hasImage) return "[Ảnh]";
  return "";
}

export function sortSupportMessages(messages: SupportMessage[]): SupportMessage[] {
  return [...messages].sort((a, b) => {
    const ta = Date.parse(a.createdAt);
    const tb = Date.parse(b.createdAt);
    const aOk = !Number.isNaN(ta);
    const bOk = !Number.isNaN(tb);
    if (aOk && bOk && ta !== tb) return ta - tb;
    if (aOk !== bOk) return aOk ? -1 : 1;
    return a.id.localeCompare(b.id);
  });
}

export async function fetchMessages(threadId: string): Promise<SupportMessage[]> {
  // PocketBase trên project này từ chối sort "created" (400) — sort client theo thời gian
  const res = await pb.collection("support_messages").getFullList({
    filter: `thread_id = "${threadId.replace(/"/g, "")}"`,
    sort: "id",
  });
  return sortSupportMessages(res.map(mapMessage));
}

export async function sendMessage(input: {
  threadId: string;
  body?: string;
  imageFile?: File | null;
  senderRole: SupportSenderRole;
}): Promise<SupportMessage> {
  const body = (input.body ?? "").trim();
  const hasImage = !!input.imageFile;

  if (!body && !hasImage) {
    throw new Error("Nhập tin nhắn hoặc đính kèm ảnh");
  }
  if (body.length > SUPPORT_MAX_BODY) {
    throw new Error(`Tin nhắn tối đa ${SUPPORT_MAX_BODY} ký tự`);
  }
  if (input.imageFile) {
    const imageError = validateSupportImage(input.imageFile);
    if (imageError) throw new Error(imageError);
  }

  if (!pb.authStore.isValid || !pb.authStore.record?.id) {
    throw new Error("Vui lòng đăng nhập");
  }

  const senderUserId = pb.authStore.record.id;
  const sentAt = new Date().toISOString();
  const form = new FormData();
  form.append("thread_id", input.threadId);
  form.append("sender_role", input.senderRole);
  form.append("sender_user_id", senderUserId);
  form.append("sent_at", sentAt);
  if (body) form.append("body", body);
  if (input.imageFile) form.append("image", input.imageFile);

  const created = await pb.collection("support_messages").create(form);
  const message = mapMessage(created);
  if (!message.createdAt) {
    message.createdAt = normalizeSupportTimestamp(sentAt);
  }

  const thread = await pb.collection("support_threads").getOne(input.threadId);
  const mapped = mapThread(thread);
  const preview = buildPreview(body, hasImage);
  const now = new Date().toISOString();

  const patch: Record<string, unknown> = {
    last_message_at: now,
    last_message_preview: preview,
  };

  if (input.senderRole === "customer") {
    patch.unread_by_admin = mapped.unreadByAdmin + 1;
  } else if (input.senderRole === "admin") {
    patch.unread_by_customer = mapped.unreadByCustomer + 1;
  }

  await pb.collection("support_threads").update(input.threadId, patch);
  window.dispatchEvent(new Event("sportkick:support-changed"));

  return message;
}
