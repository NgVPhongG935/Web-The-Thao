import type { CartItem } from "../types";
import { getTierPercent, type VipTier } from "@/lib/vip/tiers";

export interface VipPricingResult {
  items: CartItem[];
  subtotal: number;
  vipTier: VipTier;
  vipDiscountPercent: number;
  vipDiscountAmount: number;
  total: number;
}

function unitBasePrice(item: CartItem): number {
  return item.basePrice ?? item.price;
}

export function computeVipPricing(items: CartItem[], tier: VipTier): VipPricingResult {
  const vipDiscountPercent = getTierPercent(tier);
  const pricedItems = items.map((item) => ({
    ...item,
    price: unitBasePrice(item),
    basePrice: unitBasePrice(item),
  }));
  const subtotal = pricedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const vipDiscountAmount =
    vipDiscountPercent > 0 ? Math.round((subtotal * vipDiscountPercent) / 100) : 0;
  const total = Math.max(0, subtotal - vipDiscountAmount);

  return {
    items: pricedItems,
    subtotal,
    vipTier: tier,
    vipDiscountPercent,
    vipDiscountAmount,
    total,
  };
}

export function computeGuestPricing(items: CartItem[]): VipPricingResult {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return {
    items,
    subtotal,
    vipTier: "none",
    vipDiscountPercent: 0,
    vipDiscountAmount: 0,
    total: subtotal,
  };
}
