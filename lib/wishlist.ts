import pb from "@/lib/pocketbase";
import { getFullCatalog } from "@/lib/catalog";
import { mergeProductsWithPbStock } from "@/lib/inventory";
import type { Product } from "@/lib/types";
import type { RecordModel } from "pocketbase";

export interface WishlistEntry {
  id: string;
  productSlug: string;
  createdAt: string;
}

function mapWishlistRecord(r: RecordModel): WishlistEntry {
  return {
    id: r.id,
    productSlug: String(r.product_slug ?? ""),
    createdAt: r.created,
  };
}

export async function fetchMyWishlist(): Promise<WishlistEntry[]> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return [];
  const userId = pb.authStore.record.id;
  try {
    const res = await pb.collection("wishlists").getFullList({
      filter: `user_id = "${userId}"`,
      sort: "-id",
    });
    const seen = new Set<string>();
    return res
      .map(mapWishlistRecord)
      .filter((entry) => {
        const slug = entry.productSlug.trim();
        if (!slug || seen.has(slug)) return false;
        seen.add(slug);
        return true;
      });
  } catch {
    return [];
  }
}

async function resolveWishlistProducts(entries: WishlistEntry[]): Promise<Product[]> {
  if (entries.length === 0) return [];
  const slugs = new Set(entries.map((e) => e.productSlug));
  const catalog = await getFullCatalog();
  const matched = catalog.filter((p) => slugs.has(p.slug));
  return mergeProductsWithPbStock(matched);
}

export async function fetchWishlistProducts(): Promise<Product[]> {
  const entries = await fetchMyWishlist();
  const products = await resolveWishlistProducts(entries);

  if (entries.length > products.length) {
    const validSlugs = new Set(products.map((p) => p.slug));
    const orphans = entries.filter((e) => !validSlugs.has(e.productSlug));
    await Promise.all(
      orphans.map((entry) =>
        pb.collection("wishlists").delete(entry.id).catch(() => {}),
      ),
    );
  }

  return products;
}

export async function fetchWishlistCount(): Promise<number> {
  const products = await fetchWishlistProducts();
  return products.length;
}

export async function isProductWishlisted(slug: string): Promise<boolean> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return false;
  const userId = pb.authStore.record.id;
  try {
    const res = await pb.collection("wishlists").getList(1, 1, {
      filter: `user_id = "${userId}" && product_slug = "${slug.replace(/"/g, "")}"`,
    });
    return res.totalItems > 0;
  } catch {
    return false;
  }
}

export async function addToWishlist(productSlug: string): Promise<void> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) {
    throw new Error("Vui lòng đăng nhập để lưu yêu thích");
  }
  const existing = await isProductWishlisted(productSlug);
  if (existing) return;

  await pb.collection("wishlists").create({
    user_id: pb.authStore.record.id,
    product_slug: productSlug,
  });
}

export async function removeFromWishlist(productSlug: string): Promise<void> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return;
  const userId = pb.authStore.record.id;
  const res = await pb.collection("wishlists").getList(1, 1, {
    filter: `user_id = "${userId}" && product_slug = "${productSlug.replace(/"/g, "")}"`,
  });
  const record = res.items[0];
  if (record) {
    await pb.collection("wishlists").delete(record.id);
  }
}

export async function toggleWishlist(productSlug: string): Promise<boolean> {
  const on = await isProductWishlisted(productSlug);
  if (on) {
    await removeFromWishlist(productSlug);
    return false;
  }
  await addToWishlist(productSlug);
  return true;
}
