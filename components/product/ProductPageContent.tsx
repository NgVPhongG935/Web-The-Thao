"use client";

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/product/ProductDetail";
import { getCatalogProductBySlug } from "@/lib/catalog";
import { getStockBySizeForSlug, totalStockAmount } from "@/lib/inventory";
import type { Product } from "@/lib/types";

interface ProductPageContentProps {
  slug: string;
}

export function ProductPageContent({ slug }: ProductPageContentProps) {
  const [product, setProduct] = useState<Product | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const catalogProduct = await getCatalogProductBySlug(slug);
      if (cancelled) return;
      if (!catalogProduct) {
        setProduct(null);
        return;
      }
      const stockBySize = await getStockBySizeForSlug(slug);
      const stock = totalStockAmount(stockBySize);
      setProduct({ ...catalogProduct, stockBySize, stock });
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (product === undefined) {
    return (
      <div className="container mx-auto px-4 py-16 text-center text-muted-foreground">
        Đang tải...
      </div>
    );
  }

  if (!product) {
    notFound();
  }

  return <ProductDetail product={product} />;
}
