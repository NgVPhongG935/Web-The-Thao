"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getEffectivePrice } from "@/lib/data/products";
import { productImage } from "@/lib/images";
import {
  getSizeStock,
  getStockBySizeForSlug,
  isSizeInStock,
} from "@/lib/inventory";
import { useCartStore } from "@/lib/store/cart";
import type { Product, StockBySize } from "@/lib/types";
import { cn } from "@/lib/utils";

export function WishlistAddToCartDialog({
  product,
  open,
  onClose,
}: {
  product: Product | null;
  open: boolean;
  onClose: () => void;
}) {
  const [stockBySize, setStockBySize] = useState<StockBySize | undefined>();
  const [selectedSize, setSelectedSize] = useState("");
  const addItem = useCartStore((s) => s.addItem);
  const openCart = useCartStore((s) => s.openCart);

  useEffect(() => {
    if (!product || !open) return;
    setSelectedSize("");
    void getStockBySizeForSlug(product.slug).then((value) => {
      setStockBySize(value ?? product.stockBySize);
    });
  }, [product, open]);

  if (!product) return null;

  const effectivePrice = getEffectivePrice(product);

  const handleAdd = () => {
    if (!selectedSize) {
      toast.error("Chọn size trước");
      return;
    }
    if (!isSizeInStock(stockBySize, selectedSize)) {
      toast.error(`Size ${selectedSize} hết hàng`);
      return;
    }
    const lineStock = getSizeStock(stockBySize, selectedSize);
    const image =
      product.images[0] ?? productImage(product.slug, 400, 0, product.category);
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
      toast.error(`Size ${selectedSize} không đủ tồn`);
      return;
    }
    toast.success("Đã thêm vào giỏ");
    openCart();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Chọn size — {product.name}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap gap-2 py-2">
          {product.sizes.map((size) => {
            const qty = getSizeStock(stockBySize, size);
            const out = qty !== undefined && qty <= 0;
            return (
              <button
                key={size}
                type="button"
                disabled={out}
                onClick={() => setSelectedSize(size)}
                className={cn(
                  "min-w-[48px] h-10 px-3 border text-sm rounded-lg",
                  selectedSize === size
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border",
                  out && "opacity-40 line-through",
                )}
              >
                {size}
              </button>
            );
          })}
        </div>
        <Button type="button" className="w-full rounded-sm" onClick={handleAdd}>
          Thêm vào giỏ
        </Button>
      </DialogContent>
    </Dialog>
  );
}
