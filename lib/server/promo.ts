import PocketBase, { ClientResponseError } from "pocketbase";
import { PB_URL } from "@/lib/server/pb-admin";

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

async function getAdminPb(): Promise<PocketBase | null> {
  const identity =
    process.env.POCKETBASE_ADMIN_EMAIL ??
    process.env.POCKETBASE_SUPERUSER_EMAIL;
  const password =
    process.env.POCKETBASE_ADMIN_PASSWORD ??
    process.env.POCKETBASE_SUPERUSER_PASSWORD;
  if (!identity || !password) return null;
  const pb = new PocketBase(PB_URL);
  await pb.collection("_superusers").authWithPassword(identity, password);
  return pb;
}

async function findUserIdByEmail(
  pb: PocketBase,
  email: string,
): Promise<string | null> {
  try {
    const res = await pb.collection("users").getList(1, 1, {
      filter: `email = "${email.replace(/"/g, '\\"')}"`,
    });
    return res.items[0]?.id ?? null;
  } catch {
    return null;
  }
}

export async function createCustomerPromoServer(input: {
  email: string;
  code: string;
  percent: number;
  title?: string;
  body?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const pb = await getAdminPb();
  if (!pb) return { ok: false, error: "admin not configured" };

  const email = normalizeEmail(input.email);
  const userId = (await findUserIdByEmail(pb, email)) ?? "";
  const now = new Date().toISOString();

  try {
    await pb.collection("customer_promos").create({
      email,
      user_id: userId,
      code: input.code.trim().toUpperCase(),
      percent: input.percent,
      title: input.title?.trim() || `Mã giảm ${input.percent}% — SPORTKICK`,
      body:
        input.body?.trim() ||
        `Bạn nhận được mã ${input.code} giảm ${input.percent}% cho đơn hàng tiếp theo.`,
      used: false,
      sent_at: now,
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof ClientResponseError && err.status === 404) {
      return { ok: false, error: "missing customer_promos collection" };
    }
    return { ok: false, error: "cannot create promo" };
  }
}

export async function validatePromoCodeServer(input: {
  code: string;
  userId?: string;
  email?: string;
}): Promise<
  | { ok: true; promoId: string; code: string; percent: number }
  | { ok: false; error: string }
> {
  const pb = await getAdminPb();
  if (!pb) return { ok: false, error: "Chưa cấu hình server" };

  const code = input.code.trim().toUpperCase();
  if (!code) return { ok: false, error: "Nhập mã ưu đãi" };

  const email = normalizeEmail(input.email ?? "");
  const userId = input.userId?.trim() ?? "";

  try {
    const res = await pb.collection("customer_promos").getList(1, 1, {
      filter: `code = "${code.replace(/"/g, '\\"')}"`,
    });
    const record = res.items[0];
    if (!record) return { ok: false, error: "Mã không tồn tại hoặc đã hết hạn" };
    if (record.used === true) return { ok: false, error: "Mã đã được sử dụng" };

    const promoEmail = normalizeEmail(String(record.email ?? ""));
    const promoUserId = String(record.user_id ?? "");

    const ownerOk =
      (userId && promoUserId && promoUserId === userId) ||
      (email && promoEmail && promoEmail === email);

    if (!ownerOk) {
      return { ok: false, error: "Mã không thuộc tài khoản này" };
    }

    return {
      ok: true,
      promoId: record.id,
      code,
      percent: Number(record.percent) || 0,
    };
  } catch {
    return { ok: false, error: "Không kiểm tra được mã" };
  }
}

export async function redeemPromoCodeServer(input: {
  promoId: string;
  userId?: string;
  email?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const pb = await getAdminPb();
  if (!pb) return { ok: false, error: "Chưa cấu hình server" };

  const promoId = input.promoId.trim();
  if (!promoId) return { ok: false, error: "missing promoId" };

  const email = normalizeEmail(input.email ?? "");
  const userId = input.userId?.trim() ?? "";

  try {
    const record = await pb.collection("customer_promos").getOne(promoId);
    if (record.used === true) return { ok: false, error: "Mã đã được sử dụng" };

    const promoEmail = normalizeEmail(String(record.email ?? ""));
    const promoUserId = String(record.user_id ?? "");

    const ownerOk =
      (userId && promoUserId && promoUserId === userId) ||
      (email && promoEmail && promoEmail === email);

    if (!ownerOk) return { ok: false, error: "Mã không thuộc tài khoản này" };

    const now = new Date().toISOString();
    await pb.collection("customer_promos").update(promoId, {
      used: true,
      used_at: now,
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "cannot redeem" };
  }
}
