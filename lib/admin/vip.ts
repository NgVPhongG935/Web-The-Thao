import pb from "@/lib/pocketbase";
import { mapAccount, type PbAccount } from "@/lib/admin";
import { mapVipProfile, type VipProfile } from "@/lib/vip/user";
import { isVipCustomerRecord } from "@/lib/vip/eligibility";
import {
  setVipTierManual,
  unlockAndRecalculateVip,
  recalculateVipTierForUser,
} from "@/lib/vip/recalculate";
import { backfillUserVipViaApi } from "@/lib/vip/api";
import type { VipTier } from "@/lib/vip/tiers";
import type { RecordModel } from "pocketbase";

export interface VipMember extends PbAccount, VipProfile {}

function mapVipMember(r: RecordModel): VipMember {
  return {
    ...mapAccount(r),
    ...mapVipProfile(r),
  };
}

export async function fetchVipMembers(): Promise<VipMember[]> {
  try {
    const res = await pb.collection("users").getFullList({ sort: "-lifetime_spend" });
    return res
      .filter((r) => r.role !== "admin")
      .map(mapVipMember)
      .sort((a, b) => b.lifetimeSpend - a.lifetimeSpend);
  } catch {
    const res = await pb.collection("users").getFullList({ sort: "-id" });
    return res
      .filter((r) => r.role !== "admin")
      .map(mapVipMember)
      .sort((a, b) => b.lifetimeSpend - a.lifetimeSpend);
  }
}

export async function lockVipTier(userId: string, tier: VipTier) {
  return setVipTierManual(userId, tier);
}

export async function unlockVipTier(userId: string) {
  return unlockAndRecalculateVip(userId);
}

export async function backfillUserVipFromSpend(userId: string) {
  const user = (await pb.collection("users").getOne(userId)) as RecordModel;
  if (!isVipCustomerRecord(user)) {
    return "none" as VipTier;
  }

  const apiResult = await backfillUserVipViaApi(userId);
  if (apiResult.ok) return apiResult.tier;

  const orders = await pb.collection("orders").getFullList({
    filter: `user_id = "${userId}"`,
  });
  let spend = 0;
  for (const o of orders) {
    const counted =
      o.vip_spend_counted === true || isCompletedOrderStatus(o.status);
    if (counted) spend += Number(o.total_price ?? o.total ?? 0);
  }
  return recalculateVipTierForUser(userId, Math.max(0, Math.trunc(spend)));
}

function isCompletedOrderStatus(status: unknown): boolean {
  const key = String(status ?? "").toLowerCase();
  return (
    key === "completed" ||
    key === "delivered" ||
    key.includes("đã giao thành công")
  );
}

export async function backfillAllVipMembers(): Promise<number> {
  const members = await fetchVipMembers();
  let updated = 0;
  for (const member of members) {
    await backfillUserVipFromSpend(member.id);
    updated += 1;
  }
  return updated;
}

export async function markCompletedOrdersSpendCounted(): Promise<number> {
  const orders = await pb.collection("orders").getFullList({ sort: "-id" });
  let marked = 0;
  for (const o of orders) {
    if (!isCompletedOrderStatus(o.status)) continue;
    if (o.vip_spend_counted === true) continue;
    try {
      await pb.collection("orders").update(o.id, { vip_spend_counted: true });
      marked += 1;
    } catch {
      // ignore — admin có thể không sửa orders từ client
    }
  }
  return marked;
}

export { unlockAndRecalculateVip, setVipTierManual, recalculateVipTierForUser };
