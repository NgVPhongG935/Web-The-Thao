export function calculateNextStock(current, qty, direction) {
  return Math.max(0, current - direction * qty);
}

export function applyManualStockDelta(current, delta) {
  return Math.max(0, current + delta);
}

export function shouldRestoreStockOnCancel(stockDeducted) {
  return stockDeducted;
}
