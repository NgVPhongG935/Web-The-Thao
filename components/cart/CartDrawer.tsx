"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/product/ProductImage";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import { useCartStore } from "@/lib/store/cart";
import { fetchPbStockMap, getSizeStock, type PbStockEntry } from "@/lib/inventory";
import { ProductStockLine } from "@/components/product/ProductStockDisplay";
import { formatPrice } from "@/lib/format";
import { loadCurrentUserProfile, type UserProfile } from "@/lib/user-profile";
import { computeGuestPricing, computeVipPricing } from "@/lib/vip/pricing";
import { getTierLabel } from "@/lib/vip/tiers";
import { isVipCustomerRole } from "@/lib/vip/eligibility";

function useCartStockMap() {
  const items = useCartStore((s) => s.items);
  const [pbStock, setPbStock] = useState(() => new Map<string, PbStockEntry>());

  useEffect(() => {
    let cancelled = false;
    void fetchPbStockMap().then((map) => {
      if (!cancelled) setPbStock(map);
    });
    return () => {
      cancelled = true;
    };
  }, [items]);

  const getLineStock = (slug: string, size: string, fallback?: number) => {
    const entry = pbStock.get(slug);
    if (entry) {
      const qty = getSizeStock(entry.stockBySize, size);
      if (qty !== undefined) return qty;
    }
    return fallback;
  };

  return getLineStock;
}

export function CartDrawer() {
  const { items, isOpen, closeCart, removeItem, updateQuantity, getTotalPrice } =
    useCartStore();
  const getLineStock = useCartStockMap();

  const handleQuantityChange = (
    productId: string,
    size: string,
    slug: string,
    nextQty: number,
    itemStock?: number,
  ) => {
    const stock = getLineStock(slug, size, itemStock);
    const ok = updateQuantity(productId, size, nextQty, stock);
    if (!ok && stock !== undefined) {
      toast.error(`Size ${size} chỉ còn ${stock} trong kho`);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && closeCart()}>
      <SheetContent className="w-full sm:max-w-md flex flex-col">
        <SheetHeader>
          <SheetTitle>Giỏ hàng ({items.length})</SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
            <p className="mb-4">Giỏ hàng trống</p>
            <Link
              href="/category/giay-da-banh"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-none")}
              onClick={closeCart}
            >
              Tiếp tục mua sắm
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto py-4 space-y-4">
              {items.map((item) => (
                <div
                  key={`${item.productId}-${item.size}`}
                  className="flex gap-3"
                >
                  <div className="relative w-20 h-20 bg-neutral-100 shrink-0 overflow-hidden">
                    <ProductImage
                      src={item.image}
                      alt={item.name}
                      sizes="80px"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-2">
                      <Link
                        href={`/product/${item.slug}`}
                        className="text-sm line-clamp-2 hover:underline"
                        onClick={closeCart}
                      >
                        {item.name}
                      </Link>
                      <button
                        onClick={() => removeItem(item.productId, item.size)}
                        className="text-muted-foreground hover:text-foreground shrink-0"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Size: {item.size}
                    </p>
                    <ProductStockLine
                      stock={getLineStock(item.slug, item.size, item.stock)}
                      className="mt-0.5"
                    />
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center border">
                        <button
                          className="p-1.5 hover:bg-muted"
                          onClick={() =>
                            handleQuantityChange(
                              item.productId,
                              item.size,
                              item.slug,
                              item.quantity - 1,
                              item.stock,
                            )
                          }
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-3 text-sm">{item.quantity}</span>
                        <button
                          className="p-1.5 hover:bg-muted"
                          onClick={() =>
                            handleQuantityChange(
                              item.productId,
                              item.size,
                              item.slug,
                              item.quantity + 1,
                              item.stock,
                            )
                          }
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-medium">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <Separator />

            <div className="pt-4 space-y-3">
              <div className="flex justify-between text-sm font-semibold">
                <span>Tổng cộng</span>
                <span>{formatPrice(getTotalPrice())}</span>
              </div>
              <Link
                href="/cart"
                className={cn(buttonVariants(), "w-full rounded-none h-12")}
                onClick={closeCart}
              >
                Xem giỏ hàng
              </Link>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export function CartSummary() {
  const { items, removeItem, updateQuantity, clearCart } = useCartStore();
  const getLineStock = useCartStockMap();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    void loadCurrentUserProfile().then(setProfile);
  }, []);

  const pricing = useMemo(() => {
    if (profile && isVipCustomerRole(profile.role) && profile.vipPercent > 0) {
      return computeVipPricing(items, profile.vipTier);
    }
    return computeGuestPricing(items);
  }, [items, profile]);

  const handleQuantityChange = (
    productId: string,
    size: string,
    slug: string,
    nextQty: number,
    itemStock?: number,
  ) => {
    const stock = getLineStock(slug, size, itemStock);
    const ok = updateQuantity(productId, size, nextQty, stock);
    if (!ok && stock !== undefined) {
      toast.error(`Size ${size} chỉ còn ${stock} trong kho`);
    }
  };

  if (items.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground mb-6">Giỏ hàng của bạn đang trống</p>
        <Link href="/" className={cn(buttonVariants(), "rounded-none")}>
          Tiếp tục mua sắm
        </Link>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 space-y-6">
        {items.map((item) => (
          <div
            key={`${item.productId}-${item.size}`}
            className="flex gap-4 border-b pb-6"
          >
            <div className="relative w-24 h-24 md:w-32 md:h-32 bg-neutral-100 shrink-0 overflow-hidden">
              <ProductImage
                src={item.image}
                alt={item.name}
                sizes="128px"
              />
            </div>
            <div className="flex-1">
              <div className="flex justify-between gap-4">
                <div>
                  <Link
                    href={`/product/${item.slug}`}
                    className="font-medium hover:underline"
                  >
                    {item.name}
                  </Link>
                  <p className="text-sm text-muted-foreground mt-1">
                    Size: {item.size}
                  </p>
                  <ProductStockLine
                    stock={getLineStock(item.slug, item.size, item.stock)}
                    className="mt-1"
                  />
                </div>
                <button
                  onClick={() => removeItem(item.productId, item.size)}
                  className="text-muted-foreground hover:text-foreground h-fit"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center justify-between mt-4">
                <div className="flex items-center border">
                  <button
                    className="p-2 hover:bg-muted"
                    onClick={() =>
                      handleQuantityChange(
                        item.productId,
                        item.size,
                        item.slug,
                        item.quantity - 1,
                        item.stock,
                      )
                    }
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="px-4">{item.quantity}</span>
                  <button
                    className="p-2 hover:bg-muted"
                    onClick={() =>
                      handleQuantityChange(
                        item.productId,
                        item.size,
                        item.slug,
                        item.quantity + 1,
                        item.stock,
                      )
                    }
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <span className="font-medium">
                  {formatPrice(item.price * item.quantity)}
                </span>
              </div>
            </div>
          </div>
        ))}
        <Button variant="ghost" onClick={clearCart} className="text-sm">
          Xóa tất cả
        </Button>
      </div>

      <div className="border p-6 h-fit space-y-4">
        <h2 className="font-semibold">Tóm tắt đơn hàng</h2>
        {profile && profile.vipPercent > 0 && (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            VIP {getTierLabel(profile.vipTier)} — giảm {profile.vipPercent}% trên giá gốc
          </p>
        )}
        <div className="flex justify-between text-sm">
          <span>Tạm tính</span>
          <span>{formatPrice(pricing.subtotal)}</span>
        </div>
        {pricing.vipDiscountAmount > 0 && (
          <div className="flex justify-between text-sm text-amber-700 dark:text-amber-300">
            <span>Giảm VIP</span>
            <span>-{formatPrice(pricing.vipDiscountAmount)}</span>
          </div>
        )}
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>Phí vận chuyển</span>
          <span>Miễn phí</span>
        </div>
        <Separator />
        <div className="flex justify-between font-semibold">
          <span>Tổng cộng</span>
          <span>{formatPrice(pricing.total)}</span>
        </div>
        <Link href="/checkout" className={cn(buttonVariants(), "w-full rounded-none h-12")}>
          Thanh toán
        </Link>
      </div>
    </div>
  );
}
