import { mapProduct, type PbProduct } from "@/lib/admin";
import type { CategorySlug, Product, SurfaceType } from "@/lib/types";
import { products } from "@/lib/data/products";
import { getProductImages } from "@/lib/images";
import pb, { POCKETBASE_URL } from "@/lib/pocketbase";
import type { RecordModel } from "pocketbase";

/** Danh mục thật trên SP — không gồm giam-gia / hang-moi (lọc ảo) */
const PRODUCT_CATEGORIES = new Set<CategorySlug>([
  "giay-da-banh",
  "ao-dau",
  "bong",
  "phu-kien",
  "tre-em",
]);

export function parsePbCategory(raw: string): CategorySlug | undefined {
  const value = raw.trim() as CategorySlug;
  if (!value || !PRODUCT_CATEGORIES.has(value)) return undefined;
  return value;
}

function isValidSalePrice(price: number, salePrice?: number): boolean {
  return salePrice !== undefined && salePrice > 0 && salePrice < price;
}

function inferSurface(p: PbProduct): SurfaceType | undefined {
  const haystack = `${p.name} ${p.description} ${p.slug}`.toUpperCase();
  if (/\bFG\b|FIRM GROUND|SÂN CỎ TỰ NHIÊN/.test(haystack)) return "FG";
  if (/\bAG\b|ARTIFICIAL GRASS|CỎ NHÂN TẠO/.test(haystack)) return "AG";
  if (/\bTF\b|\bTURF\b|SÂN NHÂN TẠO/.test(haystack)) return "TF";
  if (/\bSG\b|SOFT GROUND/.test(haystack)) return "SG";
  return undefined;
}

export function pbProductToCatalogProduct(
  p: PbProduct,
  categoryOverride?: CategorySlug,
): Product {
  const category =
    categoryOverride ??
    parsePbCategory(p.category) ??
    ("phu-kien" satisfies CategorySlug);

  const salePrice = isValidSalePrice(p.price, p.sale_price)
    ? p.sale_price
    : undefined;

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand?.trim() || "Khác",
    price: p.price,
    salePrice,
    category,
    images: p.images.length > 0 ? p.images : getProductImages(p.slug, category),
    sizes: p.sizes.length > 0 ? p.sizes : ["Free size"],
    tags: salePrice ? ["Giảm giá"] : [],
    description: p.description?.trim() || p.name,
    specs: {},
    createdAt: new Date().toISOString(),
    stockBySize:
      Object.keys(p.stockBySize).length > 0 ? p.stockBySize : undefined,
    stock: p.stock > 0 ? p.stock : undefined,
    surface: inferSurface(p),
  };
}

export async function fetchPbProductRecords(): Promise<PbProduct[]> {
  try {
    const records = await pb.collection("products").getFullList({
      sort: "-created",
    });
    return records.map((r) => mapProduct(r));
  } catch {
    try {
      const res = await fetch(
        `${POCKETBASE_URL}/api/collections/products/records?perPage=500&sort=-created`,
        { cache: "no-store" },
      );
      if (!res.ok) return [];
      const data = (await res.json()) as { items: RecordModel[] };
      return data.items.map((r) => mapProduct(r));
    } catch {
      return [];
    }
  }
}

/** Gộp mock + PB: mock giữ category/specs; PB chỉ ghi đè khi có danh mục hợp lệ */
export function mergeCatalogProducts(
  mock: Product[],
  pbRecords: PbProduct[],
): Product[] {
  const bySlug = new Map<string, Product>();
  for (const p of mock) bySlug.set(p.slug, p);

  for (const record of pbRecords) {
    const pbCat = parsePbCategory(record.category);
    const pbView = pbProductToCatalogProduct(record, pbCat);
    const existing = bySlug.get(record.slug);

    if (existing) {
      const price = pbView.price > 0 ? pbView.price : existing.price;
      const salePrice = isValidSalePrice(price, record.sale_price)
        ? record.sale_price
        : existing.salePrice;

      bySlug.set(record.slug, {
        ...existing,
        id: pbView.id,
        name: pbView.name || existing.name,
        brand: record.brand?.trim() ? pbView.brand : existing.brand,
        price,
        salePrice,
        category: pbCat ?? existing.category,
        images: record.images.length > 0 ? pbView.images : existing.images,
        sizes: record.sizes.length > 0 ? pbView.sizes : existing.sizes,
        description: pbView.description || existing.description,
        stockBySize: pbView.stockBySize ?? existing.stockBySize,
        stock: pbView.stock ?? existing.stock,
      });
    } else if (pbCat) {
      bySlug.set(record.slug, pbView);
    }
  }

  return [...bySlug.values()];
}

export function filterProductsByCategorySlug(
  all: Product[],
  slug: string,
): Product[] {
  if (slug === "giam-gia") {
    return all.filter((p) => p.salePrice !== undefined);
  }
  if (slug === "hang-moi") {
    return all.filter((p) => p.isNew);
  }
  return all.filter((p) => p.category === slug);
}

export async function getCatalogProductsByCategory(
  slug: string,
): Promise<Product[]> {
  const pbRecords = await fetchPbProductRecords();
  const merged = mergeCatalogProducts(products, pbRecords);
  return filterProductsByCategorySlug(merged, slug);
}

export async function getCatalogProductBySlug(
  slug: string,
): Promise<Product | undefined> {
  const pbRecords = await fetchPbProductRecords();
  const merged = mergeCatalogProducts(products, pbRecords);
  const fromMerged = merged.find((p) => p.slug === slug);
  if (fromMerged) return fromMerged;

  const record = pbRecords.find((r) => r.slug === slug);
  if (!record) return undefined;
  return pbProductToCatalogProduct(record, parsePbCategory(record.category));
}

export async function getFullCatalog(): Promise<Product[]> {
  const pbRecords = await fetchPbProductRecords();
  return mergeCatalogProducts(products, pbRecords);
}

export function searchCatalogProducts(
  all: Product[],
  query: string,
  limit = 8,
): Product[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  return all
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)),
    )
    .slice(0, limit);
}

export function getSpotlightFromCatalog(all: Product[], limit = 8): Product[] {
  return [...all]
    .sort((a, b) => {
      const score = (p: Product) => (p.isNew ? 2 : 0) + (p.salePrice ? 1 : 0);
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return (
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    })
    .slice(0, limit);
}
