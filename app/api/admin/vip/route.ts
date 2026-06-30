import { NextResponse } from "next/server";
import {
  applyVipSpendDeltaServer,
  backfillUserVipFromSpendServer,
  recalculateVipTierServer,
  setVipTierManualServer,
  unlockVipServer,
} from "@/lib/server/vip-admin";
import { isVipTier, type VipTier } from "@/lib/vip/tiers";

type VipAction = "recalculate" | "apply_delta" | "lock" | "unlock" | "backfill";

export async function POST(req: Request) {
  let body: {
    action?: VipAction;
    userId?: string;
    lifetimeSpend?: number;
    delta?: number;
    orderId?: string;
    tier?: string;
    vipLocked?: boolean;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }

  const action = body.action;
  const userId = body.userId?.trim();
  if (!action || !userId) {
    return NextResponse.json({ ok: false, error: "missing action or userId" }, { status: 400 });
  }

  switch (action) {
    case "recalculate": {
      const lifetimeSpend = Math.max(0, Math.trunc(Number(body.lifetimeSpend ?? 0)));
      const result = await recalculateVipTierServer(userId, lifetimeSpend);
      if (!result.ok) {
        return NextResponse.json(result, { status: 503 });
      }
      return NextResponse.json({ ok: true, tier: result.tier, lifetimeSpend });
    }
    case "apply_delta": {
      const delta = Math.trunc(Number(body.delta ?? 0));
      const orderId = body.orderId?.trim() ?? "";
      if (!delta || !orderId) {
        return NextResponse.json({ ok: false, error: "missing delta or orderId" }, { status: 400 });
      }
      const result = await applyVipSpendDeltaServer({
        userId,
        orderId,
        delta,
        vipLocked: body.vipLocked === true,
      });
      if (!result.ok) {
        return NextResponse.json(result, { status: 503 });
      }
      return NextResponse.json({
        ok: true,
        tier: result.tier,
        lifetimeSpend: result.lifetimeSpend,
      });
    }
    case "lock": {
      const tier = isVipTier(body.tier) ? body.tier : ("none" as VipTier);
      const result = await setVipTierManualServer(userId, tier);
      if (!result.ok) {
        return NextResponse.json(result, { status: 503 });
      }
      return NextResponse.json({ ok: true, tier });
    }
    case "unlock": {
      const result = await unlockVipServer(userId);
      if (!result.ok) {
        return NextResponse.json(result, { status: 503 });
      }
      return NextResponse.json({ ok: true, tier: result.tier });
    }
    case "backfill": {
      const result = await backfillUserVipFromSpendServer(userId);
      if (!result.ok) {
        return NextResponse.json(result, { status: 503 });
      }
      return NextResponse.json({
        ok: true,
        tier: result.tier,
        lifetimeSpend: result.lifetimeSpend,
      });
    }
    default:
      return NextResponse.json({ ok: false, error: "unknown action" }, { status: 400 });
  }
}
