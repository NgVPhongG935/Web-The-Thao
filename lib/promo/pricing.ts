import type { VipTier } from "@/lib/vip/tiers";
import type { CartItem } from "@/lib/types";
import { computeGuestPricing, computeVipPricing } from "@/lib/vip/pricing";

export interface AppliedPromo {
  code: string;
  percent: number;
  promoId: string;
}

export interface OrderPricing extends ReturnType<typeof computeGuestPricing> {
  promoCode?: string;
  promoDiscountPercent: number;
  promoDiscountAmount: number;
  paymentMethod?: string;
}

export function computeOrderPricing(
  items: CartItem[],
  options?: {
    vipTier?: VipTier;
    isVip?: boolean;
    promo?: AppliedPromo | null;
  },
): OrderPricing {
  const base =
    options?.isVip && options.vipTier
      ? computeVipPricing(items, options.vipTier)
      : computeGuestPricing(items);

  const afterVip = Math.max(0, base.subtotal - base.vipDiscountAmount);
  const promoPercent = options?.promo?.percent ?? 0;
  const promoDiscountAmount =
    promoPercent > 0 ? Math.round((afterVip * promoPercent) / 100) : 0;
  const total = Math.max(0, afterVip - promoDiscountAmount);

  return {
    ...base,
    promoCode: options?.promo?.code,
    promoDiscountPercent: promoPercent,
    promoDiscountAmount,
    total,
  };
}
