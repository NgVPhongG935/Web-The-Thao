import pb from "@/lib/pocketbase";
import type { CartItem, Product, StockBySize } from "@/lib/types";
import type { RecordModel } from "pocketbase";

export type { StockBySize };

export interface PbStockEntry {
  id: string;
  slug: string;
  stockBySize: StockBySize;
}

export type StockValidationResult =
  | { ok: true }
  | { ok: false; message: string };

const LEGACY_STOCK_KEY = "*";

export function stockLineKey(slug: string, size: string) {
  return `${slug}::${size}`;
}

export function parseStockBySizeFromRecord(record: RecordModel): StockBySize {
  const raw = record.stock_by_size;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const out: StockBySize = {};
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      const size = String(key).trim();
      if (!size) continue;
      out[size] = Math.max(0, Number(value) || 0);
    }
    if (Object.keys(out).length > 0) return out;
  }

  if (record.stock != null && record.stock !== "") {
    const legacy = Math.max(0, Number(record.stock) || 0);
    return { [LEGACY_STOCK_KEY]: legacy };
  }

  return {};
}

export function isLegacyPoolStock(stockBySize: StockBySize): boolean {
  return LEGACY_STOCK_KEY in stockBySize;
}

export function buildStockBySizeForSizes(sizes: string[], qtyPerSize = 10): StockBySize {
  const out: StockBySize = {};
  for (const size of sizes) {
    out[size] = Math.max(0, qtyPerSize);
  }
  return out;
}

export function getStockBreakdownRows(
  stockBySize: StockBySize | undefined,
  sizes: string[],
): { size: string; qty: number }[] | null {
  if (!stockBySize || Object.keys(stockBySize).length === 0) return null;
  if (isLegacyPoolStock(stockBySize)) {
    return [{ size: "Tất cả size", qty: stockBySize[LEGACY_STOCK_KEY] ?? 0 }];
  }
  return sizes.map((size) => ({
    size,
    qty: stockBySize[size] ?? 0,
  }));
}

export function totalStockAmount(stockBySize: StockBySize | undefined): number | undefined {
  if (!stockBySize || Object.keys(stockBySize).length === 0) return undefined;
  if (isLegacyPoolStock(stockBySize)) return stockBySize[LEGACY_STOCK_KEY];
  return Object.values(stockBySize).reduce((sum, qty) => sum + qty, 0);
}

export function getSizeStock(
  stockBySize: StockBySize | undefined,
  size: string,
): number | undefined {
  if (!stockBySize || Object.keys(stockBySize).length === 0) return undefined;
  if (isLegacyPoolStock(stockBySize)) return stockBySize[LEGACY_STOCK_KEY];
  return stockBySize[size] ?? 0;
}

export function isInStock(stock: number | undefined): boolean {
  if (stock === undefined) return true;
  return stock > 0;
}

export function isSizeInStock(stockBySize: StockBySize | undefined, size: string): boolean {
  const qty = getSizeStock(stockBySize, size);
  if (qty === undefined) return true;
  return qty > 0;
}

export function isProductInStock(stockBySize: StockBySize | undefined): boolean {
  const total = totalStockAmount(stockBySize);
  if (total === undefined) return true;
  return total > 0;
}

export function stockLabel(stock: number | undefined): string | null {
  if (stock === undefined) return null;
  if (stock <= 0) return "Hết hàng";
  if (stock <= 5) return `Còn ${stock}`;
  return `Còn ${stock} sp`;
}

export function totalQtyForLine(
  items: CartItem[],
  slug: string,
  size: string,
  exclude?: Pick<CartItem, "productId" | "size">,
) {
  return items
    .filter(
      (item) =>
        item.slug === slug &&
        item.size === size &&
        !(exclude && item.productId === exclude.productId && item.size === exclude.size),
    )
    .reduce((sum, item) => sum + item.quantity, 0);
}

/** @deprecated Dùng totalQtyForLine — giữ cho tương thích tạm */
export function totalQtyForSlug(items: CartItem[], slug: string, exclude?: CartItem) {
  return items
    .filter(
      (item) =>
        item.slug === slug &&
        !(exclude && item.productId === exclude.productId && item.size === exclude.size),
    )
    .reduce((sum, item) => sum + item.quantity, 0);
}

export function groupCartQtyBySlugAndSize(items: CartItem[]): Map<string, number> {
  const byKey = new Map<string, number>();
  for (const item of items) {
    const key = stockLineKey(item.slug, item.size);
    byKey.set(key, (byKey.get(key) ?? 0) + item.quantity);
  }
  return byKey;
}

export async function fetchPbStockMap(): Promise<Map<string, PbStockEntry>> {
  try {
    const res = await pb.collection("products").getFullList({
      fields: "id,slug,stock,stock_by_size",
    });
    const map = new Map<string, PbStockEntry>();
    for (const record of res) {
      const slug = String(record.slug ?? "").trim();
      if (!slug) continue;
      map.set(slug, {
        id: record.id,
        slug,
        stockBySize: parseStockBySizeFromRecord(record),
      });
    }
    return map;
  } catch {
    return new Map();
  }
}

export async function getStockBySizeForSlug(slug: string): Promise<StockBySize | undefined> {
  const map = await fetchPbStockMap();
  const entry = map.get(slug);
  if (!entry || Object.keys(entry.stockBySize).length === 0) return undefined;
  return entry.stockBySize;
}

/** Tổng tồn — dùng hiển thị thẻ sản phẩm */
export async function getStockForSlug(slug: string): Promise<number | undefined> {
  const stockBySize = await getStockBySizeForSlug(slug);
  return totalStockAmount(stockBySize);
}

export function mergeProductStock(
  product: Product,
  stockMap: Map<string, PbStockEntry>,
): Product {
  const entry = stockMap.get(product.slug);
  if (!entry || Object.keys(entry.stockBySize).length === 0) return product;
  return {
    ...product,
    stockBySize: entry.stockBySize,
    stock: totalStockAmount(entry.stockBySize),
  };
}

export async function mergeProductsWithPbStock(products: Product[]): Promise<Product[]> {
  const stockMap = await fetchPbStockMap();
  return products.map((product) => mergeProductStock(product, stockMap));
}

function resolveAvailableStockForLine(
  slug: string,
  size: string,
  items: CartItem[],
  stockMap: Map<string, PbStockEntry>,
): number | undefined {
  const entry = stockMap.get(slug);
  if (entry) return getSizeStock(entry.stockBySize, size);

  const fromCart = items.find(
    (item) => item.slug === slug && item.size === size && item.stock !== undefined,
  );
  return fromCart?.stock;
}

export async function enrichCartItemsStock(items: CartItem[]): Promise<CartItem[]> {
  const stockMap = await fetchPbStockMap();
  if (stockMap.size === 0) return items;
  return items.map((item) => {
    const entry = stockMap.get(item.slug);
    if (!entry) return item;
    const stock = getSizeStock(entry.stockBySize, item.size);
    if (stock === undefined) return item;
    return { ...item, stock };
  });
}

export async function validateOrderStock(items: CartItem[]): Promise<StockValidationResult> {
  if (items.length === 0) {
    return { ok: false, message: "Giỏ hàng trống" };
  }

  const stockMap = await fetchPbStockMap();
  const wanted = groupCartQtyBySlugAndSize(items);

  for (const [key, qty] of wanted) {
    const [slug, size] = key.split("::");
    if (!slug || !size) continue;

    const available = resolveAvailableStockForLine(slug, size, items, stockMap);
    if (available === undefined) continue;

    if (qty > available) {
      const item = items.find((i) => i.slug === slug && i.size === size);
      const name = item?.name ?? slug;
      return {
        ok: false,
        message:
          available <= 0
            ? `${name} size ${size} đã hết hàng.`
            : `${name} size ${size} chỉ còn ${available} trong kho.`,
      };
    }
  }

  return { ok: true };
}

/** Trừ tồn kho theo slug + size trên PocketBase */
export async function decrementStockForOrder(items: CartItem[]): Promise<void> {
  const stockMap = await fetchPbStockMap();
  if (stockMap.size === 0) return;

  const wanted = groupCartQtyBySlugAndSize(items);
  for (const [key, qty] of wanted) {
    const [slug, size] = key.split("::");
    if (!slug || !size) continue;

    const entry = stockMap.get(slug);
    if (!entry) continue;

    const current = getSizeStock(entry.stockBySize, size);
    if (current === undefined) continue;

    const nextStock = Math.max(0, current - qty);
    if (nextStock === current) continue;

    const nextStockBySize = { ...entry.stockBySize };
    if (isLegacyPoolStock(nextStockBySize)) {
      nextStockBySize[LEGACY_STOCK_KEY] = nextStock;
    } else {
      nextStockBySize[size] = nextStock;
    }

    try {
      await pb.collection("products").update(entry.id, {
        stock_by_size: nextStockBySize,
        stock: totalStockAmount(nextStockBySize) ?? 0,
      });
      entry.stockBySize = nextStockBySize;
    } catch {
      // PB rule có thể chỉ cho admin update
    }
  }
}
