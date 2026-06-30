import type { Order, OrderStatus } from "@/lib/types";

const prefix = "sportkick-order-seen-";

export function loadOrderSeen(userId: string): Record<string, OrderStatus> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(`${prefix}${userId}`);
    return raw ? (JSON.parse(raw) as Record<string, OrderStatus>) : {};
  } catch {
    return {};
  }
}

export function saveOrderSeen(userId: string, map: Record<string, OrderStatus>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${prefix}${userId}`, JSON.stringify(map));
}

export function seedUnseenOrders(
  orders: Order[],
  seen: Record<string, OrderStatus>,
): Record<string, OrderStatus> {
  const next = { ...seen };
  for (const o of orders) {
    if (!(o.orderCode in next)) next[o.orderCode] = o.status;
  }
  return next;
}

export function getUnseenUpdates(
  orders: Order[],
  seen: Record<string, OrderStatus>,
) {
  return orders
    .filter((o) => o.orderCode in seen && seen[o.orderCode] !== o.status)
    .map((o) => ({ order: o, previousStatus: seen[o.orderCode]! }));
}

export function markOrdersSeen(userId: string, orders: Order[]) {
  const seen = loadOrderSeen(userId);
  for (const o of orders) seen[o.orderCode] = o.status;
  saveOrderSeen(userId, seen);
}
