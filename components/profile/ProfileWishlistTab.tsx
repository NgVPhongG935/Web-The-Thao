"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { ProductCard } from "@/components/product/ProductCard";
import { WishlistAddToCartDialog } from "@/components/profile/WishlistAddToCartDialog";
import { fetchWishlistProducts, removeFromWishlist } from "@/lib/wishlist";
import { pbErrorMessage } from "@/lib/pocketbase";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ProfileWishlistTab() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [cartProduct, setCartProduct] = useState<Product | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setProducts(await fetchWishlistProducts());
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Không tải được yêu thích");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const handleRemove = async (slug: string) => {
    try {
      await removeFromWishlist(slug);
      setProducts((prev) => prev.filter((p) => p.slug !== slug));
      toast.success("Đã xóa khỏi yêu thích");
      window.dispatchEvent(new CustomEvent("sportkick:wishlist-changed"));
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Xóa thất bại");
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground py-8 text-center">Đang tải...</p>;
  }

  if (products.length === 0) {
    return (
      <div className="rounded-sm border border-dashed border-border px-4 py-10 text-center space-y-3">
        <p className="text-sm text-muted-foreground">Chưa có sản phẩm yêu thích.</p>
        <Link
          href="/category/giay-da-banh"
          className={cn(buttonVariants({ variant: "outline" }), "rounded-sm")}
        >
          Khám phá sản phẩm
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        {products.map((product) => (
          <div key={product.slug} className="relative space-y-2">
            <ProductCard product={product} />
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                className="flex-1 rounded-sm text-xs h-8"
                onClick={() => setCartProduct(product)}
              >
                Thêm giỏ
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-sm text-xs h-8"
                onClick={() => void handleRemove(product.slug)}
              >
                Xóa
              </Button>
            </div>
          </div>
        ))}
      </div>
      <WishlistAddToCartDialog
        product={cartProduct}
        open={cartProduct != null}
        onClose={() => setCartProduct(null)}
      />
    </>
  );
}
