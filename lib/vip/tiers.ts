export type VipTier = "none" | "member" | "silver" | "gold" | "diamond";

export interface VipTierDefinition {
  tier: VipTier;
  label: string;
  minSpend: number;
  percent: number;
}

/** Thứ tự tăng dần — dùng cho progress UI */
export const VIP_TIER_LADDER: readonly VipTierDefinition[] = [
  { tier: "member", label: "Member", minSpend: 11_000_000, percent: 3 },
  { tier: "silver", label: "Silver", minSpend: 15_000_000, percent: 7 },
  { tier: "gold", label: "Gold", minSpend: 25_000_000, percent: 12 },
  { tier: "diamond", label: "Diamond", minSpend: 40_000_000, percent: 20 },
] as const;

const TIER_PERCENT: Record<VipTier, number> = {
  none: 0,
  member: 3,
  silver: 7,
  gold: 12,
  diamond: 20,
};

const TIER_LABEL_VI: Record<VipTier, string> = {
  none: "Chưa VIP",
  member: "Member",
  silver: "Silver",
  gold: "Gold",
  diamond: "Diamond",
};

export function isVipTier(value: unknown): value is VipTier {
  return (
    value === "none" ||
    value === "member" ||
    value === "silver" ||
    value === "gold" ||
    value === "diamond"
  );
}

export function parseVipTier(value: unknown): VipTier {
  return isVipTier(value) ? value : "none";
}

export function getTierPercent(tier: VipTier): number {
  return TIER_PERCENT[tier] ?? 0;
}

export function getTierLabel(tier: VipTier): string {
  return TIER_LABEL_VI[tier] ?? TIER_LABEL_VI.none;
}

export function resolveTierFromSpend(spend: number): VipTier {
  const safeSpend = Math.max(0, Math.trunc(spend));
  let resolved: VipTier = "none";
  for (const entry of VIP_TIER_LADDER) {
    if (safeSpend >= entry.minSpend) resolved = entry.tier;
  }
  return resolved;
}

export function getNextTier(current: VipTier): VipTierDefinition | null {
  if (current === "diamond") return null;
  const idx = VIP_TIER_LADDER.findIndex((t) => t.tier === current);
  if (idx === -1) return VIP_TIER_LADDER[0] ?? null;
  return VIP_TIER_LADDER[idx + 1] ?? null;
}

export function spendUntilNextTier(spend: number, current: VipTier): number | null {
  const next = getNextTier(current);
  if (!next) return null;
  return Math.max(0, next.minSpend - Math.max(0, Math.trunc(spend)));
}

export const VIP_SPEND_STATUSES = new Set(["completed", "delivered"]);

export function isOrderStatusSpendCountable(status: string): boolean {
  return VIP_SPEND_STATUSES.has(status);
}
