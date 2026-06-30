import pb from "@/lib/pocketbase";
import { normalizeSupportTimestamp } from "@/lib/support/date";
import type { RecordModel } from "pocketbase";

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt: string;
  lastDiscountCode: string | null;
  lastDiscountPercent: number | null;
  lastDiscountSentAt: string;
}

function mapSubscriber(r: RecordModel): NewsletterSubscriber {
  const record = r as Record<string, unknown>;
  return {
    id: r.id,
    email: String(r.email ?? "").trim(),
    createdAt: normalizeSupportTimestamp(
      record.subscribed_at ?? record.created ?? record.updated,
    ),
    lastDiscountCode: record.last_discount_code
      ? String(record.last_discount_code)
      : null,
    lastDiscountPercent:
      record.last_discount_percent != null
        ? Number(record.last_discount_percent)
        : null,
    lastDiscountSentAt: normalizeSupportTimestamp(record.last_discount_sent_at),
  };
}

export async function fetchNewsletterSubscribers(): Promise<NewsletterSubscriber[]> {
  const res = await pb.collection("subscribers").getFullList({ sort: "-id" });
  return res.map(mapSubscriber);
}

export async function deleteNewsletterSubscriber(id: string): Promise<void> {
  await pb.collection("subscribers").delete(id);
}

export async function sendSubscriberDiscount(input: {
  subscriberId: string;
  percent: number;
}): Promise<{
  email: string;
  code: string;
  percent: number;
  emailSent: boolean;
  emailNote?: string;
}> {
  const token = pb.authStore.token;
  if (!token) throw new Error("Vui lòng đăng nhập admin");

  const res = await fetch("/api/admin/newsletter", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
    body: JSON.stringify({
      action: "send_discount",
      subscriberId: input.subscriberId,
      percent: input.percent,
    }),
  });

  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    email?: string;
    code?: string;
    percent?: number;
    emailSent?: boolean;
    emailNote?: string;
  };

  if (!res.ok || !data.ok || !data.code || !data.email) {
    throw new Error(data.error ?? "Gửi mã ưu đãi thất bại");
  }

  return {
    email: data.email,
    code: data.code,
    percent: data.percent ?? input.percent,
    emailSent: data.emailSent === true,
    emailNote: data.emailNote,
  };
}
