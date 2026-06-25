/// <reference path="../pb_data/types.d.ts" />

/**
 * Trừ / hoàn tồn kho đơn hàng.
 * Chạy PocketBase từ thư mục dự án: cd d:\webmoi && pocketbase serve --http="127.0.0.1:8080"
 */

const CANCELLED_STATUS = "Đã hủy";
const PENDING_STATUS = "Chờ xử lý";

function normalizeItems(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeStockBySize(raw) {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return { ...raw };
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return { ...parsed };
      }
    } catch {
      return {};
    }
  }
  return {};
}

function totalStock(stockBySize) {
  if (!stockBySize || typeof stockBySize !== "object") return 0;
  return Object.values(stockBySize).reduce(
    (sum, n) => sum + Math.max(0, Number(n) || 0),
    0,
  );
}

function findProductBySlug(slug) {
  try {
    return $app.findFirstRecordByData("products", "slug", slug);
  } catch {
    try {
      return $app.findFirstRecordByFilter(
        "products",
        "slug = {:slug}",
        { slug: slug },
      );
    } catch {
      return null;
    }
  }
}

function isStockDeducted(record) {
  return record.get("stock_deducted") === true;
}

function markStockDeducted(record) {
  try {
    record.set("stock_deducted", true);
    $app.save(record);
    return true;
  } catch {
    return false;
  }
}

function clearStockDeducted(record) {
  try {
    record.set("stock_deducted", false);
    $app.save(record);
    return true;
  } catch {
    return false;
  }
}

function adjustStockForItems(items, direction) {
  const list = normalizeItems(items);
  if (list.length === 0) return { changed: false, details: [] };

  let changed = false;
  const details = [];

  for (const item of list) {
    const slug = item?.slug;
    const size = item?.size;
    const qty = Math.max(0, Number(item?.quantity) || 0);
    if (!slug || !size || qty === 0) {
      details.push({ slug, size, qty, skipped: "missing slug/size/qty" });
      continue;
    }

    const product = findProductBySlug(slug);
    if (!product) {
      details.push({ slug, size, qty, skipped: "product not found" });
      continue;
    }

    const stockBySize = normalizeStockBySize(product.get("stock_by_size"));
    const legacyKey = "*";
    const isLegacy = legacyKey in stockBySize;
    const current = isLegacy
      ? Number(stockBySize[legacyKey]) || 0
      : Number(stockBySize[size]) || 0;
    const next = Math.max(0, current - direction * qty);

    if (next === current) {
      details.push({ slug, size, current, next, skipped: "unchanged" });
      continue;
    }

    if (isLegacy) {
      stockBySize[legacyKey] = next;
    } else {
      stockBySize[size] = next;
    }

    product.set("stock_by_size", stockBySize);
    product.set("stock", totalStock(stockBySize));
    $app.save(product);
    changed = true;
    details.push({ slug, size, current, next, productId: product.id });
  }

  return { changed, details };
}

function applyStockForOrderRecord(order) {
  if (isStockDeducted(order)) {
    return { ok: true, skipped: true, changed: false };
  }

  const items = order.get("items");
  const result = adjustStockForItems(items, 1);
  if (result.changed) {
    markStockDeducted(order);
  }
  return { ok: true, skipped: false, changed: result.changed, details: result.details };
}

routerAdd("POST", "/api/sportkick/apply-order-stock", (e) => {
  const body = e.requestInfo().body || {};
  const orderId = body.orderId;
  if (!orderId) {
    return e.json(400, { ok: false, error: "missing orderId" });
  }

  let order;
  try {
    order = $app.findRecordById("orders", orderId);
  } catch {
    return e.json(404, { ok: false, error: "order not found" });
  }

  const result = applyStockForOrderRecord(order);
  return e.json(200, result);
});

onRecordAfterUpdateSuccess((e) => {
  const oldRecord = e.record.originalCopy();
  if (!oldRecord) {
    e.next();
    return;
  }

  const oldStatus = oldRecord.get("status");
  const newStatus = e.record.get("status");
  if (oldStatus === newStatus) {
    e.next();
    return;
  }

  const items = e.record.get("items");
  const deducted = isStockDeducted(e.record);

  if (newStatus === CANCELLED_STATUS && oldStatus !== CANCELLED_STATUS) {
    if (deducted) {
      adjustStockForItems(items, -1);
      clearStockDeducted(e.record);
    }
    e.next();
    return;
  }

  if (oldStatus === CANCELLED_STATUS && newStatus !== CANCELLED_STATUS) {
    const result = adjustStockForItems(items, 1);
    if (result.changed) {
      markStockDeducted(e.record);
    }
    e.next();
    return;
  }

  if (
    !deducted &&
    oldStatus === PENDING_STATUS &&
    newStatus !== CANCELLED_STATUS
  ) {
    const result = adjustStockForItems(items, 1);
    if (result.changed) {
      markStockDeducted(e.record);
    }
  }

  e.next();
}, "orders");
