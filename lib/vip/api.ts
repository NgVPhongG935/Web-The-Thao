import type { VipTier } from "@/lib/vip/tiers";

type VipApiResult =
  | { ok: true; tier?: VipTier; lifetimeSpend?: number }
  | { ok: false; error?: string };

async function callVipApi(body: Record<string, unknown>): Promise<VipApiResult> {
  try {
    const res = await fetch("/api/admin/vip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as VipApiResult & {
      tier?: VipTier;
      lifetimeSpend?: number;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error ?? `HTTP ${res.status}` };
    }
    return data;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Không gọi được API VIP",
    };
  }
}

export async function recalculateVipViaApi(userId: string, lifetimeSpend: number) {
  const result = await callVipApi({ action: "recalculate", userId, lifetimeSpend });
  if (!result.ok) return { ok: false as const, error: result.error };
  return { ok: true as const, tier: result.tier ?? ("none" as VipTier) };
}

export async function applyVipSpendDeltaViaApi(params: {
  userId: string;
  orderId: string;
  delta: number;
  vipLocked: boolean;
}) {
  return callVipApi({
    action: "apply_delta",
    userId: params.userId,
    orderId: params.orderId,
    delta: params.delta,
    vipLocked: params.vipLocked,
  });
}

export async function setVipTierManualViaApi(userId: string, tier: VipTier) {
  const result = await callVipApi({ action: "lock", userId, tier });
  if (!result.ok) return { ok: false as const, error: result.error };
  return { ok: true as const };
}

export async function unlockVipViaApi(userId: string) {
  const result = await callVipApi({ action: "unlock", userId });
  if (!result.ok) return { ok: false as const, error: result.error };
  return { ok: true as const, tier: result.tier ?? ("none" as VipTier) };
}

export async function backfillUserVipViaApi(userId: string) {
  const result = await callVipApi({ action: "backfill", userId });
  if (!result.ok) return { ok: false as const, error: result.error };
  return {
    ok: true as const,
    tier: result.tier ?? ("none" as VipTier),
    lifetimeSpend: result.lifetimeSpend ?? 0,
  };
}
