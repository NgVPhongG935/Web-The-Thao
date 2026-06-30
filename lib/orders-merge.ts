import type { Order } from "@/lib/types";

function normalizePhone(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 9) digits = `0${digits}`;
  return digits;
}

function orderCodeKey(order: Order): string | null {
  const code = order.orderCode?.trim();
  return code || null;
}

export function isFallbackOrderCode(code: string, recordId?: string): boolean {
  if (!code.startsWith("SK-") || !recordId) return false;
  return code === `SK-${recordId.slice(-8).toUpperCase()}`;
}

/** Cùng đơn khi trùng id/mã, hoặc cùng SĐT + tổng + thời gian gần nhau */
export function ordersLikelySame(a: Order, b: Order): boolean {
  if (a.id && b.id && a.id === b.id) return true;

  const codeA = orderCodeKey(a);
  const codeB = orderCodeKey(b);
  if (codeA && codeB && codeA === codeB) return true;

  const phoneA = normalizePhone(a.phone);
  const phoneB = normalizePhone(b.phone);
  if (!phoneA || phoneA !== phoneB) return false;
  if (a.total !== b.total) return false;

  const timeDiff = Math.abs(
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  return timeDiff < 5 * 60_000;
}

function pickDisplayOrderCode(remote: Order, local?: Order): string {
  const remoteCode = orderCodeKey(remote);
  const localCode = local ? orderCodeKey(local) : null;
  if (
    localCode &&
    remoteCode &&
    remote.id &&
    isFallbackOrderCode(remoteCode, remote.id)
  ) {
    return localCode;
  }
  return remoteCode ?? localCode ?? remote.orderCode;
}

/** Gộp đơn PB + local — ưu tiên bản trên PocketBase khi trùng id / mã đơn */
export function mergeOrderLists(remote: Order[], local: Order[]): Order[] {
  const merged = new Map<string, Order>();

  const add = (order: Order, key?: string) => {
    const k = key ?? order.id ?? orderCodeKey(order) ?? `anon:${order.phone}:${order.createdAt}:${order.total}`;
    merged.set(k, order);
  };

  for (const remoteOrder of remote) {
    add(remoteOrder);
  }

  for (const localOrder of local) {
    const remoteMatch = remote.find((r) => ordersLikelySame(r, localOrder));
    if (remoteMatch) {
      const winner: Order = {
        ...remoteMatch,
        orderCode: pickDisplayOrderCode(remoteMatch, localOrder),
      };
      add(winner, remoteMatch.id ?? orderCodeKey(remoteMatch) ?? undefined);
      continue;
    }
    add(localOrder);
  }

  return [...merged.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

/** Xóa bản local cũ khi PocketBase đã có cùng đơn */
export function reconcileLocalOrdersWithRemote(remote: Order[], local: Order[]): Order[] {
  const remoteIds = new Set(remote.map((o) => o.id).filter(Boolean));
  const remoteCodes = new Set(
    remote.map((o) => orderCodeKey(o)).filter((c): c is string => !!c),
  );

  return local.filter((order) => {
    if (order.id && remoteIds.has(order.id)) return false;
    const code = orderCodeKey(order);
    if (code && remoteCodes.has(code)) return false;
    if (remote.some((r) => ordersLikelySame(r, order))) return false;
    return true;
  });
}

export function fallbackOrderCode(record: { id?: string; order_code?: unknown }): string {
  const code = String(record.order_code ?? "").trim();
  if (code) return code;
  const id = String(record.id ?? "").trim();
  if (!id) return "SK-UNKNOWN";
  return `SK-${id.slice(-8).toUpperCase()}`;
}
