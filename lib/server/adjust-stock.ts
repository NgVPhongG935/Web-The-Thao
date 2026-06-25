import type {
  CartItem,
  InventoryHistoryDirection,
  InventoryHistoryReason,
  StockBySize,
} from "@/lib/types";
import {
  getSizeStock,
  isLegacyPoolStock,
  parseStockBySizeFromRecord,
  totalStockAmount,
} from "@/lib/inventory";
import { calculateNextStock } from "@/lib/stock-math";

const PB_URL =
  process.env.NEXT_PUBLIC_POCKETBASE_URL ?? "http://127.0.0.1:8080";

const LEGACY_KEY = "*";

function groupQty(items: CartItem[]) {
  const map = new Map<string, number>();
  for (const item of items) {
    if (!item.slug || !item.size) continue;
    const key = `${item.slug}::${item.size}`;
    map.set(key, (map.get(key) ?? 0) + item.quantity);
  }
  return map;
}

async function getAdminToken(): Promise<
  { ok: true; token: string } | { ok: false; error: string }
> {
  const identity =
    process.env.POCKETBASE_ADMIN_EMAIL ??
    process.env.POCKETBASE_SUPERUSER_EMAIL;
  const password =
    process.env.POCKETBASE_ADMIN_PASSWORD ??
    process.env.POCKETBASE_SUPERUSER_PASSWORD;
  if (!identity || !password) {
    return {
      ok: false,
      error:
        "Thiếu POCKETBASE_ADMIN_EMAIL / POCKETBASE_ADMIN_PASSWORD trong .env.local — tạo file rồi khởi động lại npm run dev",
    };
  }

  const res = await fetch(
    `${PB_URL}/api/collections/_superusers/auth-with-password`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identity, password }),
      cache: "no-store",
    },
  );
  if (!res.ok) {
    return {
      ok: false,
      error:
        "Sai tài khoản Superuser PocketBase — dùng email/mật khẩu Admin tại http://127.0.0.1:8080/_/ (không phải tài khoản khách đăng ký trên web)",
    };
  }
  const data = (await res.json()) as { token?: string };
  if (!data.token) {
    return { ok: false, error: "PocketBase không trả token đăng nhập" };
  }
  return { ok: true, token: data.token };
}

async function pbAdminRequest(
  token: string,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  return fetch(`${PB_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
}

export interface AdjustStockResult {
  ok: boolean;
  changed: boolean;
  details: Array<Record<string, unknown>>;
  error?: string;
}

export interface InventoryHistoryActorInput {
  userId?: string;
  name?: string;
  email?: string;
}

export interface AdjustStockContext {
  orderId?: string;
  orderCode?: string;
  reason: InventoryHistoryReason;
  actor?: InventoryHistoryActorInput;
  note?: string;
}

export async function adjustStockForItemsServer(
  items: CartItem[],
  direction: 1 | -1,
  context?: AdjustStockContext,
): Promise<AdjustStockResult> {
  const auth = await getAdminToken();
  if (!auth.ok) {
    return {
      ok: false,
      changed: false,
      details: [],
      error: auth.error,
    };
  }
  const token = auth.token;

  const wanted = groupQty(items);
  const details: Array<Record<string, unknown>> = [];
  let changed = false;

  for (const [key, qty] of wanted) {
    const [slug, size] = key.split("::");
    if (!slug || !size || qty <= 0) continue;

    const listRes = await pbAdminRequest(
      token,
      `/api/collections/products/records?filter=${encodeURIComponent(`slug="${slug}"`)}&perPage=1`,
    );
    if (!listRes.ok) {
      details.push({ slug, size, error: `list HTTP ${listRes.status}` });
      continue;
    }
    const listData = (await listRes.json()) as {
      items?: Array<Record<string, unknown>>;
    };
    const record = listData.items?.[0];
    if (!record?.id) {
      details.push({ slug, size, skipped: "product not found" });
      continue;
    }

    const stockBySize = parseStockBySizeFromRecord(
      record as Parameters<typeof parseStockBySizeFromRecord>[0],
    );
    const current = getSizeStock(stockBySize, size);
    if (current === undefined) {
      details.push({ slug, size, skipped: "no stock for size" });
      continue;
    }

    const next = calculateNextStock(current, qty, direction);
    if (next === current) {
      details.push({ slug, size, current, skipped: "unchanged" });
      continue;
    }

    const nextStockBySize: StockBySize = { ...stockBySize };
    if (isLegacyPoolStock(nextStockBySize)) {
      nextStockBySize[LEGACY_KEY] = next;
    } else {
      nextStockBySize[size] = next;
    }

    const patchRes = await pbAdminRequest(
      token,
      `/api/collections/products/records/${record.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          stock_by_size: nextStockBySize,
          stock: totalStockAmount(nextStockBySize) ?? 0,
        }),
      },
    );
    if (!patchRes.ok) {
      details.push({ slug, size, error: `patch HTTP ${patchRes.status}` });
      continue;
    }

    changed = true;
    details.push({ slug, size, current, next, productId: record.id });

    if (context) {
      await pbAdminRequest(token, `/api/collections/inventory_history/records`, {
        method: "POST",
        body: JSON.stringify({
          product_id: record.id,
          product_slug: slug,
          product_name: String(record.name ?? slug),
          order_id: context.orderId ?? "",
          order_code: context.orderCode ?? "",
          size,
          quantity: qty,
          direction: direction === 1 ? "out" : "in" satisfies InventoryHistoryDirection,
          reason: context.reason,
          stock_before: current,
          stock_after: next,
          actor_user_id: context.actor?.userId ?? "",
          actor_name: context.actor?.name ?? "",
          actor_email: context.actor?.email ?? "",
          note: context.note ?? "",
        }),
      }).catch(() => null);
    }
  }

  return { ok: true, changed, details };
}

export async function setOrderStockDeductedServer(
  orderId: string,
  value: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await getAdminToken();
  if (!auth.ok) return { ok: false, error: auth.error };

  const res = await pbAdminRequest(
    auth.token,
    `/api/collections/orders/records/${orderId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ stock_deducted: value }),
    },
  );

  if (res.ok) return { ok: true };

  // Nếu field chưa tồn tại hoặc rules chặn, không làm crash luồng tồn kho.
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  return { ok: false, error: data.message ?? `HTTP ${res.status}` };
}

export async function fetchOrderStockDeductedServer(orderId: string): Promise<boolean | null> {
  const auth = await getAdminToken();
  if (!auth.ok) return null;

  const res = await pbAdminRequest(
    auth.token,
    `/api/collections/orders/records/${orderId}?fields=id,stock_deducted`,
  );
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as { stock_deducted?: unknown };
  return data.stock_deducted === true;
}

export async function tryPocketBaseHookApplyStock(orderId: string) {
  const res = await fetch(`${PB_URL}/api/sportkick/apply-order-stock`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId }),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}
