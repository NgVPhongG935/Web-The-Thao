export function calculateNextStock(current: number, qty: number, direction: 1 | -1) {
  return Math.max(0, current - direction * qty);
}

export function applyManualStockDelta(current: number, delta: number) {
  return Math.max(0, current + delta);
}

export function shouldRestoreStockOnCancel(stockDeducted: boolean) {
  return stockDeducted;
}
