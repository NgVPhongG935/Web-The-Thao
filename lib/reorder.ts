import { getProductBySlug } from "@/lib/data/products";
import { getStockBySizeForSlug, isSizeInStock } from "@/lib/inventory";
import { useCartStore } from "@/lib/store/cart";
import type { Order } from "@/lib/types";

export async function reorderOrderItems(
  order: Order,
): Promise<{ added: number; skipped: string[] }> {
  const addItem = useCartStore.getState().addItem;
  let added = 0;
  const skipped: string[] = [];

  for (const item of order.items) {
    const product = getProductBySlug(item.slug);
    if (!product) {
      skipped.push(`${item.name} (không còn bán)`);
      continue;
    }

    const stockBySize = (await getStockBySizeForSlug(item.slug)) ?? product.stockBySize;
    const lineStock = stockBySize?.[item.size] ?? product.stock;

    if (!isSizeInStock(stockBySize, item.size)) {
      skipped.push(`${item.name} · size ${item.size}`);
      continue;
    }

    for (let q = 0; q < item.quantity; q++) {
      const ok = addItem(
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          image: product.images[0] ?? item.image,
          size: item.size,
          price: item.price,
          basePrice: item.basePrice ?? product.price,
        },
        lineStock,
      );
      if (!ok) {
        skipped.push(`${item.name} · size ${item.size} (hết tồn)`);
        break;
      }
      added++;
    }
  }

  return { added, skipped };
}
