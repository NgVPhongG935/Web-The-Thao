import pb from "@/lib/pocketbase";
import { normalizeSupportTimestamp } from "@/lib/support/date";
import type { CustomerPromo } from "@/lib/promo/types";
import type { RecordModel } from "pocketbase";

function mapPromo(r: RecordModel): CustomerPromo {
  const record = r as Record<string, unknown>;
  return {
    id: r.id,
    email: String(r.email ?? ""),
    userId: String(r.user_id ?? ""),
    code: String(r.code ?? "").toUpperCase(),
    percent: Number(r.percent) || 0,
    title: String(r.title ?? ""),
    body: String(r.body ?? ""),
    used: r.used === true,
    sentAt: normalizeSupportTimestamp(record.sent_at ?? record.created),
    usedAt: normalizeSupportTimestamp(record.used_at),
  };
}

export async function fetchMyPromos(): Promise<CustomerPromo[]> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return [];
  const userId = pb.authStore.record.id;
  const email = String(pb.authStore.record.email ?? "").trim();
  const filter = email
    ? `(user_id = "${userId}" || email = "${email.replace(/"/g, '\\"')}")`
    : `user_id = "${userId}"`;

  const res = await pb.collection("customer_promos").getFullList({
    filter,
    sort: "-id",
  });
  return res.map(mapPromo);
}

export async function validatePromoCode(code: string): Promise<{
  promoId: string;
  code: string;
  percent: number;
}> {
  const token = pb.authStore.token;
  if (!token) throw new Error("Vui lòng đăng nhập để dùng mã ưu đãi");

  const res = await fetch("/api/promo/validate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
    body: JSON.stringify({ code }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    promoId?: string;
    code?: string;
    percent?: number;
  };
  if (!res.ok || !data.ok || !data.promoId || !data.code) {
    throw new Error(data.error ?? "Mã không hợp lệ");
  }
  return {
    promoId: data.promoId,
    code: data.code,
    percent: data.percent ?? 0,
  };
}

export async function redeemPromoCode(promoId: string): Promise<void> {
  const token = pb.authStore.token;
  if (!token) throw new Error("Vui lòng đăng nhập");
  const res = await fetch("/api/promo/redeem", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
    },
    body: JSON.stringify({ promoId }),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error ?? "Không đánh dấu được mã đã dùng");
  }
}
