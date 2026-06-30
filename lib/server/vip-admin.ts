import { resolveTierFromSpend, type VipTier } from "@/lib/vip/tiers";
import { getAdminToken, pbAdminRequest } from "@/lib/server/pb-admin";

function isCompletedOrderStatus(status: unknown): boolean {
  const key = String(status ?? "").toLowerCase();
  return (
    key === "completed" ||
    key === "delivered" ||
    key.includes("đã giao thành công")
  );
}

function normalizePhone(phone: unknown): string {
  let digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length === 9) digits = `0${digits}`;
  return digits;
}

function buildPhoneFilter(phone: string): string {
  const normalized = normalizePhone(phone);
  if (!normalized) return "";
  const parts = [`phone = "${normalized}"`];
  if (/^\d+$/.test(normalized)) parts.push(`phone = ${Number(normalized)}`);
  if (normalized.startsWith("0")) {
    const withoutZero = normalized.slice(1);
    if (withoutZero) parts.push(`phone = ${Number(withoutZero)}`);
  }
  return parts.length > 1 ? `(${parts.join(" || ")})` : parts[0];
}

async function listOrdersForUser(
  token: string,
  userId: string,
  phone: string,
): Promise<Array<Record<string, unknown>>> {
  const byUserRes = await pbAdminRequest(
    token,
    `/api/collections/orders/records?perPage=500&filter=${encodeURIComponent(`user_id = "${userId}"`)}`,
  );
  const byUser = byUserRes.ok
    ? ((await byUserRes.json()) as { items?: Array<Record<string, unknown>> }).items ?? []
    : [];

  const phoneFilter = buildPhoneFilter(phone);
  let byPhone: Array<Record<string, unknown>> = [];
  if (phoneFilter) {
    const byPhoneRes = await pbAdminRequest(
      token,
      `/api/collections/orders/records?perPage=500&filter=${encodeURIComponent(phoneFilter)}`,
    );
    byPhone = byPhoneRes.ok
      ? ((await byPhoneRes.json()) as { items?: Array<Record<string, unknown>> }).items ?? []
      : [];
  }

  const merged = new Map<string, Record<string, unknown>>();
  for (const order of [...byUser, ...byPhone]) {
    if (order.id) merged.set(String(order.id), order);
  }
  return [...merged.values()];
}

function sumCompletedSpend(orders: Array<Record<string, unknown>>): number {
  let spend = 0;
  for (const o of orders) {
    if (!isCompletedOrderStatus(o.status)) continue;
    spend += Number(o.total_price ?? o.total ?? 0);
  }
  return Math.max(0, Math.trunc(spend));
}

export async function patchUserVipServer(
  userId: string,
  patch: Record<string, unknown>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const res = await pbAdminRequest(
    auth.token,
    `/api/collections/users/records/${userId}`,
    { method: "PATCH", body: JSON.stringify(patch) },
  );
  if (res.ok) return { ok: true };
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  return { ok: false, error: data.message ?? `HTTP ${res.status}` };
}

export async function recalculateVipTierServer(
  userId: string,
  lifetimeSpend: number,
): Promise<{ ok: true; tier: VipTier } | { ok: false; error: string }> {
  const tier = resolveTierFromSpend(lifetimeSpend);
  const result = await patchUserVipServer(userId, {
    lifetime_spend: lifetimeSpend,
    vip_tier: tier,
  });
  if (!result.ok) return result;
  return { ok: true, tier };
}

export async function applyVipSpendDeltaServer(params: {
  userId: string;
  orderId: string;
  delta: number;
  vipLocked: boolean;
}): Promise<{ ok: true; tier: VipTier; lifetimeSpend: number } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const userRes = await pbAdminRequest(
    auth.token,
    `/api/collections/users/records/${params.userId}`,
  );
  if (!userRes.ok) {
    return { ok: false, error: `Không đọc được user HTTP ${userRes.status}` };
  }
  const user = (await userRes.json()) as Record<string, unknown>;
  const currentSpend = Math.max(0, Math.trunc(Number(user.lifetime_spend ?? 0)));
  const nextSpend = Math.max(0, currentSpend + params.delta);
  const tier = resolveTierFromSpend(nextSpend);

  const patch: Record<string, unknown> = { lifetime_spend: nextSpend };
  if (!params.vipLocked) patch.vip_tier = tier;

  const patchRes = await patchUserVipServer(params.userId, patch);
  if (!patchRes.ok) return patchRes;

  if (params.orderId) {
    await pbAdminRequest(
      auth.token,
      `/api/collections/orders/records/${params.orderId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ vip_spend_counted: params.delta > 0 }),
      },
    ).catch(() => null);
  }

  return { ok: true, tier: params.vipLocked ? resolveTierFromSpend(currentSpend) : tier, lifetimeSpend: nextSpend };
}

export async function setVipTierManualServer(
  userId: string,
  tier: VipTier,
): Promise<{ ok: true } | { ok: false; error: string }> {
  return patchUserVipServer(userId, {
    vip_locked: true,
    vip_locked_tier: tier,
    vip_tier: tier,
  });
}

export async function unlockVipServer(
  userId: string,
): Promise<{ ok: true; tier: VipTier } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const userRes = await pbAdminRequest(
    auth.token,
    `/api/collections/users/records/${userId}`,
  );
  if (!userRes.ok) {
    return { ok: false, error: `Không đọc được user HTTP ${userRes.status}` };
  }
  const user = (await userRes.json()) as Record<string, unknown>;
  const lifetimeSpend = Math.max(0, Math.trunc(Number(user.lifetime_spend ?? 0)));
  const tier = resolveTierFromSpend(lifetimeSpend);

  const result = await patchUserVipServer(userId, {
    vip_locked: false,
    vip_locked_tier: "none",
    vip_tier: tier,
    lifetime_spend: lifetimeSpend,
  });
  if (!result.ok) return result;
  return { ok: true, tier };
}

export async function backfillUserVipFromSpendServer(
  userId: string,
): Promise<{ ok: true; tier: VipTier; lifetimeSpend: number } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const userRes = await pbAdminRequest(
    auth.token,
    `/api/collections/users/records/${userId}`,
  );
  if (!userRes.ok) {
    return { ok: false, error: `Không đọc được user HTTP ${userRes.status}` };
  }
  const user = (await userRes.json()) as Record<string, unknown>;
  if (String(user.role ?? "").trim() === "admin") {
    return { ok: true, tier: "none", lifetimeSpend: 0 };
  }

  const phone = normalizePhone(user.phone);
  const orders = await listOrdersForUser(auth.token, userId, phone);
  const spend = sumCompletedSpend(orders);
  const tier = resolveTierFromSpend(spend);

  const patchRes = await patchUserVipServer(userId, {
    lifetime_spend: spend,
    vip_tier: user.vip_locked === true ? user.vip_tier : tier,
  });
  if (!patchRes.ok) return patchRes;

  for (const order of orders) {
    if (!isCompletedOrderStatus(order.status) || !order.id) continue;
    await pbAdminRequest(
      auth.token,
      `/api/collections/orders/records/${order.id}`,
      { method: "PATCH", body: JSON.stringify({ vip_spend_counted: true }) },
    ).catch(() => null);

    if (!String(order.user_id ?? "").trim() && userId) {
      await pbAdminRequest(
        auth.token,
        `/api/collections/orders/records/${order.id}`,
        { method: "PATCH", body: JSON.stringify({ user_id: userId }) },
      ).catch(() => null);
    }
  }

  return { ok: true, tier: user.vip_locked === true ? (String(user.vip_tier) as VipTier) : tier, lifetimeSpend: spend };
}
