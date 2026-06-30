"use client";

import { useEffect, useState } from "react";
import { ProductCard } from "@/components/product/ProductCard";
import { getReviewSummariesForSlugs } from "@/lib/reviews";
import type { ReviewSummary } from "@/lib/reviews";
import type { Product } from "@/lib/types";
import { mergeProductsWithPbStock } from "@/lib/inventory";

interface ProductGridProps {
  products: Product[];
}

export function ProductGrid({ products }: ProductGridProps) {
  const [merged, setMerged] = useState(products);
  const [summaries, setSummaries] = useState<Map<string, ReviewSummary>>(new Map());

  useEffect(() => {
    let cancelled = false;
    void mergeProductsWithPbStock(products).then((next) => {
      if (!cancelled) setMerged(next);
    });
    return () => {
      cancelled = true;
    };
  }, [products]);

  useEffect(() => {
    let cancelled = false;
    void getReviewSummariesForSlugs(merged.map((p) => p.slug)).then((map) => {
      if (!cancelled) setSummaries(map);
    });
    return () => {
      cancelled = true;
    };
  }, [merged]);

  if (merged.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        Không tìm thấy sản phẩm phù hợp.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
      {merged.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          reviewSummary={summaries.get(product.slug)}
        />
      ))}
    </div>
  );
}
