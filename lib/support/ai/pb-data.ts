import { mapOrder, mapProduct } from "@/lib/admin";
import { formatPrice } from "@/lib/format";
import { orderStatusLabel } from "@/lib/orders";
import { pbAdminRequest } from "@/lib/server/pb-admin";
import type { RecordModel } from "pocketbase";

type ListResponse = {
  items?: Array<Record<string, unknown>>;
  totalItems?: number;
  totalPages?: number;
};

export async function fetchAllAdminRecords(
  token: string,
  collection: string,
  params = "",
): Promise<Array<Record<string, unknown>>> {
  const items: Array<Record<string, unknown>> = [];
  let page = 1;
  const perPage = 200;

  while (true) {
    const prefix = params ? `${params.replace(/&$/, "")}&` : "";
    const res = await pbAdminRequest(
      token,
      `/api/collections/${collection}/records?${prefix}page=${page}&perPage=${perPage}&sort=-created`,
    );
    if (!res.ok) break;
    const data = (await res.json()) as ListResponse;
    items.push(...(data.items ?? []));
    if (page >= (data.totalPages ?? 1)) break;
    page += 1;
  }

  return items;
}

export async function fetchCollectionTotal(
  token: string,
  collection: string,
  filter = "",
): Promise<number> {
  const filterQs = filter ? `filter=${encodeURIComponent(filter)}&` : "";
  const res = await pbAdminRequest(
    token,
    `/api/collections/${collection}/records?${filterQs}page=1&perPage=1`,
  );
  if (!res.ok) return 0;
  const data = (await res.json()) as ListResponse;
  return data.totalItems ?? 0;
}

function pickInStockSizes(stockBySize: Record<string, number> | undefined): string {
  if (!stockBySize) return "hết";
  const sizes = Object.entries(stockBySize)
    .filter(([, qty]) => qty > 0)
    .map(([size]) => size);
  return sizes.length ? sizes.join(", ") : "hết";
}

export type ProductSnapshot = {
  name: string;
  slug: string;
  brand: string;
  category: string;
  price: number;
  sale_price: number | null;
  stock: number;
  sizes_in_stock: string;
};

export function toProductSnapshot(r: RecordModel): ProductSnapshot {
  const p = mapProduct(r);
  const price = p.sale_price ?? p.price;
  return {
    name: p.name,
    slug: p.slug,
    brand: p.brand,
    category: p.category,
    price,
    sale_price: p.sale_price ?? null,
    stock: p.stock,
    sizes_in_stock: pickInStockSizes(p.stockBySize),
  };
}

export function formatProductCatalog(products: ProductSnapshot[]): string {
  return JSON.stringify(products, null, 0);
}

export function formatUserOrders(
  records: Array<Record<string, unknown>>,
): string {
  const lines = records.map((r) => {
    const o = mapOrder(r as RecordModel);
    return `- ${o.orderCode}: ${orderStatusLabel(o.status)}, tổng ${formatPrice(o.total)}`;
  });
  return lines.join("\n") || "Chưa có đơn";
}
