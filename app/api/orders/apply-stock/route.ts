import { NextResponse } from "next/server";
import type { CartItem, InventoryHistoryActorInput, InventoryHistoryReason } from "@/lib/types";
import { shouldRestoreStockOnCancel } from "@/lib/stock-math";
import {
  adjustStockForItemsServer,
  fetchOrderStockDeductedServer,
  setOrderStockDeductedServer,
  tryPocketBaseHookApplyStock,
} from "@/lib/server/adjust-stock";

export async function POST(req: Request) {
  let body: {
    orderId?: string;
    orderCode?: string;
    items?: CartItem[];
    direction?: unknown;
    reason?: unknown;
    note?: unknown;
    actor?: InventoryHistoryActorInput;
  };
  try {
    body = (await req.json()) as {
      orderId?: string;
      orderCode?: string;
      items?: CartItem[];
      direction?: unknown;
      reason?: unknown;
      note?: unknown;
      actor?: InventoryHistoryActorInput;
    };
  } catch {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }

  const orderId = body.orderId?.trim();
  const orderCode = body.orderCode?.trim();
  const items = Array.isArray(body.items) ? body.items : [];
  const direction: 1 | -1 = body.direction === -1 ? -1 : 1;
  const actor = body.actor;
  const note = typeof body.note === "string" ? body.note.trim() : "";
  const reason =
    body.reason === "order_cancel_restore" || body.reason === "admin_manual_adjust"
      ? (body.reason as InventoryHistoryReason)
      : ("order_deduct" as InventoryHistoryReason);

  if (!orderId && items.length === 0) {
    return NextResponse.json(
      { ok: false, error: "missing orderId or items" },
      { status: 400 },
    );
  }

  // Hoàn kho: bắt buộc có items, không gọi PB hook (hook chỉ xử lý trừ kho)
  if (direction === -1) {
    if (items.length === 0) {
      return NextResponse.json(
        { ok: false, error: "missing items for restore" },
        { status: 400 },
      );
    }
    if (orderId) {
      const deducted = await fetchOrderStockDeductedServer(orderId);
      if (deducted !== null && !shouldRestoreStockOnCancel(deducted)) {
        return NextResponse.json({ ok: true, skipped: true, changed: false, details: [] });
      }
    }
    const result = await adjustStockForItemsServer(items, -1, {
      orderId,
      orderCode,
      reason,
      actor,
      note,
    });
    if (!result.ok) return NextResponse.json(result, { status: 503 });
    if (orderId) {
      await setOrderStockDeductedServer(orderId, false).catch(() => {});
    }
    return NextResponse.json(result, { status: 200 });
  }

  if (orderId) {
    const hook = await tryPocketBaseHookApplyStock(orderId);
    if (hook.ok) {
      return NextResponse.json(hook.data, { status: 200 });
    }
    if (hook.status !== 404) {
      return NextResponse.json(hook.data, { status: hook.status });
    }
  }

  if (items.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "PocketBase hook chưa chạy — cần items trong body hoặc cấu hình POCKETBASE_ADMIN_* trong .env.local",
      },
      { status: 503 },
    );
  }

  const result = await adjustStockForItemsServer(items, 1, {
    orderId,
    orderCode,
    reason,
    actor,
    note,
  });
  if (!result.ok) {
    return NextResponse.json(result, { status: 503 });
  }
  if (orderId && result.changed) {
    await setOrderStockDeductedServer(orderId, true).catch(() => {});
  }
  return NextResponse.json(result, { status: 200 });
}
