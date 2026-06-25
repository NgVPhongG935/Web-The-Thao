import type { CartItem, InventoryHistoryActorInput, InventoryHistoryReason } from "@/lib/types";

export interface ApplyOrderStockResult {
  ok: boolean;
  changed?: boolean;
  skipped?: boolean;
  error?: string;
  details?: Array<Record<string, unknown>>;
}

/** Trừ tồn kho sau khi đơn đã lưu trên PocketBase */
export async function requestApplyOrderStock(
  orderId: string,
  items: CartItem[],
  direction: 1 | -1 = 1,
  options?: {
    orderCode?: string;
    reason?: InventoryHistoryReason;
    note?: string;
    actor?: InventoryHistoryActorInput;
  },
): Promise<ApplyOrderStockResult> {
  try {
    const res = await fetch("/api/orders/apply-stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId,
        orderCode: options?.orderCode,
        items,
        direction,
        reason: options?.reason,
        note: options?.note,
        actor: options?.actor,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as ApplyOrderStockResult;
    if (!res.ok) {
      return { ok: false, error: data.error ?? `HTTP ${res.status}`, details: data.details };
    }
    return data;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "unknown" };
  }
}
