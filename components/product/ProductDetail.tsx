"use client";

import { useEffect, useState } from "react";
import { ProductImage } from "@/components/product/ProductImage";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ProductCard } from "@/components/product/ProductCard";
import type { Product, StockBySize } from "@/lib/types";
import { formatPrice, getDiscountPercent } from "@/lib/format";
import { getEffectivePrice, getRelatedProducts } from "@/lib/data/products";
import { productImage } from "@/lib/images";
import {
  getSizeStock,
  getStockBreakdownRows,
  getStockBySizeForSlug,
  isInStock,
  isSizeInStock,
  mergeProductsWithPbStock,
  totalStockAmount,
} from "@/lib/inventory";
import {
  ProductStockBadge,
  ProductStockBreakdown,
  ProductStockPanel,
} from "@/components/product/ProductStockDisplay";
import { useCartStore } from "@/lib/store/cart";
import { ProductReviews } from "@/components/product/ProductReviews";
import { WishlistButton } from "@/components/wishlist/WishlistButton";
import { cn } from "@/lib/utils";

interface ProductDetailProps {
  product: Product;
}

export function ProductDetail({ product }: ProductDetailProps) {
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedImage, setSelectedImage] = useState(0);
  const addItem = useCartStore((s) => s.addItem);
  const router = useRouter();
  const [related, setRelated] = useState<Product[]>([]);
  const [stockBySize, setStockBySize] = useState<StockBySize | undefined>(
    product.stockBySize,
  );

  useEffect(() => {
    setStockBySize(product.stockBySize);
  }, [product.stockBySize]);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      void getStockBySizeForSlug(product.slug).then((value) => {
        if (!cancelled && value) setStockBySize(value);
      });
    };
    refresh();
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
    };
  }, [product.slug]);

  useEffect(() => {
    let cancelled = false;
    void mergeProductsWithPbStock(getRelatedProducts(product)).then((next) => {
      if (!cancelled) setRelated(next);
    });
    return () => {
      cancelled = true;
    };
  }, [product]);

  const effectivePrice = getEffectivePrice(product);
  const hasSale = product.salePrice !== undefined;
  const totalStock = totalStockAmount(stockBySize);
  const breakdownRows = getStockBreakdownRows(stockBySize, product.sizes) ?? [];
  const canAddToCart = selectedSize
    ? isSizeInStock(stockBySize, selectedSize)
    : isInStock(totalStock);

  const handleAddToCart = (redirect = false) => {
    if (!selectedSize) {
      toast.error("Vui lòng chọn size trước khi thêm vào giỏ");
      return;
    }
    if (!isSizeInStock(stockBySize, selectedSize)) {
      toast.error(`Size ${selectedSize} đã hết hàng`);
      return;
    }
    const lineStock = getSizeStock(stockBySize, selectedSize);
    const image =
      product.images[0] ??
      productImage(product.slug, 400, 0, product.category);
    const added = addItem(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        image,
        size: selectedSize,
        price: effectivePrice,
        basePrice: product.price,
      },
      lineStock,
    );

    if (!added) {
      toast.error(
        lineStock !== undefined
          ? `Size ${selectedSize} chỉ còn ${lineStock} trong kho`
          : "Không thể thêm vào giỏ hàng",
      );
      return;
    }
    toast.success("Đã thêm vào giỏ hàng");
    if (redirect) {
      router.push("/cart");
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      <div className="grid md:grid-cols-2 gap-8 md:gap-12 lg:gap-16">
        <div>
          <div className="surface-card overflow-hidden p-2 mb-4">
            <div className="relative aspect-square overflow-hidden rounded-lg bg-secondary">
              <ProductImage
                src={product.images[selectedImage]}
                alt={product.name}
                sizes="(max-width: 768px) 100vw, 50vw"
                priority
              />
            </div>
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedImage(i)}
                  className={`relative w-16 h-16 border-2 rounded-lg overflow-hidden transition-colors ${
                    selectedImage === i ? "border-primary" : "border-border hover:border-primary/50"
                  }`}
                >
                  <ProductImage src={img} alt="" sizes="64px" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-[11px] uppercase tracking-wider text-primary/80 mb-1 font-medium">
            {product.brand}
          </p>
          <div className="flex items-start justify-between gap-3 mb-4">
            <h1 className="font-heading text-2xl md:text-3xl lg:text-4xl font-semibold text-balance tracking-tight">
              {product.name}
            </h1>
            <WishlistButton
              productSlug={product.slug}
              className="shrink-0 mt-1 h-10 w-10 rounded-full border border-border"
            />
          </div>

          <div className="flex items-baseline gap-3 mb-5 tabular-nums">
            <span
              className={`text-2xl font-semibold ${hasSale ? "text-[var(--sale)]" : ""}`}
            >
              {formatPrice(effectivePrice)}
            </span>
            {hasSale && (
              <>
                <span className="text-muted-foreground line-through text-base">
                  {formatPrice(product.price)}
                </span>
                <Badge variant="destructive" className="rounded-full">
                  -{getDiscountPercent(product.price, product.salePrice!)}%
                </Badge>
              </>
            )}
          </div>

          <ProductStockPanel
            stock={totalStock}
            sizeLabel="Tổng tất cả size"
            className="mb-4"
          />

          {breakdownRows.length > 0 && totalStock !== undefined && (
            <ProductStockBreakdown
              rows={breakdownRows}
              selectedSize={selectedSize}
              total={totalStock}
              onSelectSize={setSelectedSize}
              className="mb-6"
            />
          )}

          <div className="flex flex-wrap gap-2 mb-6">
            {product.tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="rounded-full">
                {tag}
              </Badge>
            ))}
            {totalStock !== undefined && (
              <ProductStockBadge stock={totalStock} size="md" />
            )}
          </div>

          <div className="mb-6">
            <p className="text-sm font-medium mb-3">
              Chọn size {selectedSize ? `— ${selectedSize}` : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((size) => {
                const sizeStock = getSizeStock(stockBySize, size);
                const sizeOut = sizeStock !== undefined && sizeStock <= 0;
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={sizeOut}
                    onClick={() => setSelectedSize(size)}
                    className={cn(
                      "min-w-[48px] h-10 px-3 border text-sm rounded-lg transition-colors relative",
                      selectedSize === size
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border hover:border-primary/50",
                      sizeOut && "opacity-40 cursor-not-allowed line-through",
                    )}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mb-8">
            <Button
              type="button"
              className="flex-1 rounded-full h-12"
              onClick={() => handleAddToCart(false)}
              disabled={!canAddToCart}
            >
              {!selectedSize
                ? "Chọn size"
                : canAddToCart
                  ? "Thêm vào giỏ"
                  : "Hết hàng"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="flex-1 rounded-full h-12"
              onClick={() => handleAddToCart(true)}
              disabled={!canAddToCart}
            >
              Mua ngay
            </Button>
          </div>

          <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
            {product.description}
          </p>

          <div className="surface-card p-5">
            <h3 className="text-sm font-semibold mb-3">Thông số</h3>
            <dl className="space-y-2 text-sm">
              {Object.entries(product.specs).map(([key, value]) => (
                <div key={key} className="flex justify-between gap-4 border-b border-border/50 pb-2 last:border-0 last:pb-0">
                  <dt className="text-muted-foreground">{key}</dt>
                  <dd className="font-medium text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      <ProductReviews productSlug={product.slug} productName={product.name} />

      {related.length > 0 && (
        <section className="mt-16 pt-12 border-t border-border/60">
          <h2 className="font-heading text-xl md:text-2xl font-semibold tracking-tight mb-8 text-center">
            Có thể bạn thích
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
