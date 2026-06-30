import type { RecordModel } from "pocketbase";
import {
  getTierPercent,
  parseVipTier,
  resolveTierFromSpend,
  type VipTier,
} from "@/lib/vip/tiers";
import { isVipCustomerRecord } from "@/lib/vip/eligibility";

export interface VipProfile {
  vipTier: VipTier;
  lifetimeSpend: number;
  vipLocked: boolean;
  vipLockedTier?: VipTier;
  vipPercent: number;
}

export function parseLifetimeSpend(value: unknown): number {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.trunc(n));
}

export function getEffectiveVipTier(record: Record<string, unknown>): VipTier {
  const locked = record.vip_locked === true;
  if (locked) {
    const lockedTier = parseVipTier(record.vip_locked_tier);
    if (lockedTier !== "none") return lockedTier;
    const current = parseVipTier(record.vip_tier);
    if (current !== "none") return current;
  }
  const stored = parseVipTier(record.vip_tier);
  if (stored !== "none") return stored;
  return resolveTierFromSpend(parseLifetimeSpend(record.lifetime_spend));
}

export function mapVipProfile(record: RecordModel | null | undefined): VipProfile {
  if (!record || !isVipCustomerRecord(record)) {
    return {
      vipTier: "none",
      lifetimeSpend: 0,
      vipLocked: false,
      vipPercent: 0,
    };
  }
  const lifetimeSpend = parseLifetimeSpend(record.lifetime_spend);
  const vipTier = getEffectiveVipTier(record as Record<string, unknown>);
  return {
    vipTier,
    lifetimeSpend,
    vipLocked: record.vip_locked === true,
    vipLockedTier: parseVipTier(record.vip_locked_tier) || undefined,
    vipPercent: getTierPercent(vipTier),
  };
}
