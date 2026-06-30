export type SupportSenderRole = "customer" | "admin" | "ai";

export interface SupportThread {
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  lastMessageAt: string | null;
  lastMessagePreview: string;
  unreadByAdmin: number;
  unreadByCustomer: number;
  escalatedToHuman: boolean;
  escalatedAt: string | null;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  threadId: string;
  senderRole: SupportSenderRole;
  senderUserId: string;
  body: string;
  imageUrl: string | null;
  createdAt: string;
}

export const SUPPORT_MAX_BODY = 2000;
export const SUPPORT_MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export const SUPPORT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
