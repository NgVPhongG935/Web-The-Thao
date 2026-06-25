import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ProductImage } from "@/components/product/ProductImage";
import type { Product } from "@/lib/types";
import { formatPrice, getDiscountPercent } from "@/lib/format";
import { getEffectivePrice } from "@/lib/data/products";
import { isInStock } from "@/lib/inventory";
import {
  ProductStockBadge,
  ProductStockLine,
} from "@/components/product/ProductStockDisplay";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const effectivePrice = getEffectivePrice(product);
  const hasSale = product.salePrice !== undefined;
  const inStock = isInStock(product.stock);

  return (
    <Link href={`/product/${product.slug}`} className="group block">
      <div className="surface-card surface-card-hover overflow-hidden mb-3 p-2">
        <div className="relative aspect-square overflow-hidden rounded-lg bg-secondary">
          <ProductImage
            src={product.images[0]}
            alt={product.name}
            className={`transition-transform duration-500 ease-out group-hover:scale-[1.03] ${!inStock && product.stock !== undefined ? "opacity-60" : ""}`}
          />
          <div className="absolute top-2 left-2 flex flex-col gap-1">
            {product.stock !== undefined && (
              <ProductStockBadge stock={product.stock} size="sm" />
            )}
            {product.isNew && (
              <Badge className="rounded-sm bg-foreground text-background text-[10px] font-normal">
                Hàng mới
              </Badge>
            )}
            {hasSale && (
              <Badge className="rounded-sm bg-[var(--sale)] text-white text-[10px] font-normal border-0">
                -{getDiscountPercent(product.price, product.salePrice!)}%
              </Badge>
            )}
          </div>
        </div>
      </div>
      <p className="text-[11px] uppercase tracking-wider text-primary/80 mb-1 font-medium">
        {product.brand}
      </p>
      <h3 className="text-sm leading-snug line-clamp-2 mb-2 group-hover:text-primary transition-colors font-medium">
        {product.name}
      </h3>
      <div className="flex items-baseline gap-2 text-sm tabular-nums">
        <span className={hasSale ? "text-[var(--sale)] font-medium" : "font-medium"}>
          {formatPrice(effectivePrice)}
        </span>
        {hasSale && (
          <span className="text-muted-foreground line-through text-xs">
            {formatPrice(product.price)}
          </span>
        )}
      </div>
      <ProductStockLine stock={product.stock} />
    </Link>
  );
}
