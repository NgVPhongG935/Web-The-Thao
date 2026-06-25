export function formatPrice(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getDiscountPercent(price: number, salePrice: number): number {
  if (price <= 0) return 0;
  return Math.round(((price - salePrice) / price) * 100);
}

export function salePriceFromPercent(price: number, percent: number): number {
  const clamped = Math.min(100, Math.max(0, percent));
  return Math.round(price * (1 - clamped / 100));
}
