import pb from "@/lib/pocketbase";
import type { Order, OrderStatus } from "@/lib/types";
import {
  isOrderStatusSpendCountable,
  resolveTierFromSpend,
  type VipTier,
} from "@/lib/vip/tiers";
import { parseLifetimeSpend } from "@/lib/vip/user";
import { isVipCustomerRecord } from "@/lib/vip/eligibility";
import {
  applyVipSpendDeltaViaApi,
  recalculateVipViaApi,
  setVipTierManualViaApi,
  unlockVipViaApi,
} from "@/lib/vip/api";
import type { RecordModel } from "pocketbase";

function wasSpendCounted(order: Order): boolean {
  return order.spendCounted === true;
}

export async function recalculateVipTierForUser(userId: string, lifetimeSpend: number) {
  const record = (await pb.collection("users").getOne(userId)) as RecordModel;
  if (!isVipCustomerRecord(record)) return "none" as VipTier;

  const result = await recalculateVipViaApi(userId, lifetimeSpend);
  if (result.ok) return result.tier;

  const tier = resolveTierFromSpend(lifetimeSpend);
  try {
    await pb.collection("users").update(userId, {
      lifetime_spend: lifetimeSpend,
      vip_tier: tier,
    });
  } catch {
    // PB rules có thể chặn — cần API /api/admin/vip
  }
  return tier;
}

export async function handleVipSpendOnOrderStatusChange(
  before: Order,
  afterStatus: OrderStatus,
  orderId: string,
) {
  const userId = before.userId;
  if (!userId) return;

  const wasCounted = wasSpendCounted(before);
  const countNow = isOrderStatusSpendCountable(afterStatus);
  const cancelled = afterStatus === "cancelled";

  let delta = 0;
  if (!wasCounted && countNow) delta = before.total;
  else if (wasCounted && cancelled) delta = -before.total;
  else return;

  try {
    const record = (await pb.collection("users").getOne(userId)) as RecordModel;
    if (!isVipCustomerRecord(record)) return;
    const vipLocked = record.vip_locked === true;

    const apiResult = await applyVipSpendDeltaViaApi({
      userId,
      orderId,
      delta,
      vipLocked,
    });
    if (apiResult.ok) return;

    const lifetimeSpend = parseLifetimeSpend(record.lifetime_spend);
    const nextSpend = Math.max(0, lifetimeSpend + delta);
    if (vipLocked) {
      await recalculateVipViaApi(userId, nextSpend);
    } else {
      await recalculateVipTierForUser(userId, nextSpend);
    }
    try {
      await pb.collection("orders").update(orderId, {
        vip_spend_counted: delta > 0,
      });
    } catch {
      // ignore
    }
  } catch {
    // Không chặn đổi trạng thái đơn
  }
}

export async function unlockAndRecalculateVip(userId: string) {
  const record = (await pb.collection("users").getOne(userId)) as RecordModel;
  if (!isVipCustomerRecord(record)) {
    throw new Error("Tài khoản admin không tham gia chương trình VIP");
  }

  const apiResult = await unlockVipViaApi(userId);
  if (apiResult.ok) return apiResult.tier;

  const lifetimeSpend = parseLifetimeSpend(record.lifetime_spend);
  return recalculateVipTierForUser(userId, lifetimeSpend);
}

export async function setVipTierManual(userId: string, tier: VipTier) {
  const record = (await pb.collection("users").getOne(userId)) as RecordModel;
  if (!isVipCustomerRecord(record)) {
    throw new Error("Tài khoản admin không tham gia chương trình VIP");
  }

  const apiResult = await setVipTierManualViaApi(userId, tier);
  if (apiResult.ok) return;

  try {
    await pb.collection("users").update(userId, {
      vip_locked: true,
      vip_locked_tier: tier,
      vip_tier: tier,
    });
  } catch {
    throw new Error(
      apiResult.error ??
        "Không cập nhật được hạng VIP — kiểm tra POCKETBASE_ADMIN_* trong .env.local",
    );
  }
}
