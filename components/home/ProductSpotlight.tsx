"use client";

import { useEffect, useState } from "react";
import { ProductCard } from "@/components/product/ProductCard";
import { SectionHeading } from "@/components/ui/SectionHeading";
import {
  getFullCatalog,
  getSpotlightFromCatalog,
} from "@/lib/catalog";
import { getReviewSummariesForSlugs, type ReviewSummary } from "@/lib/reviews";
import type { Product } from "@/lib/types";

export function ProductSpotlight() {
  const [products, setProducts] = useState<Product[]>([]);
  const [summaries, setSummaries] = useState<Map<string, ReviewSummary>>(new Map());

  useEffect(() => {
    let cancelled = false;
    void getFullCatalog().then((catalog) => {
      if (!cancelled) setProducts(getSpotlightFromCatalog(catalog));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (products.length === 0) return;
    let cancelled = false;
    void getReviewSummariesForSlugs(products.map((p) => p.slug)).then((map) => {
      if (!cancelled) setSummaries(map);
    });
    return () => {
      cancelled = true;
    };
  }, [products]);

  return (
    <section className="container mx-auto px-4 py-14 md:py-20">
      <SectionHeading
        eyebrow="Gợi ý"
        title="Sản phẩm nổi bật"
        subtitle="Những mẫu giày và áo đấu được yêu thích nhất tuần này"
      />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            reviewSummary={summaries.get(product.slug)}
          />
        ))}
      </div>
    </section>
  );
}
