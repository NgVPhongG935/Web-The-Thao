import test from "node:test";
import assert from "node:assert/strict";
import {
  applyManualStockDelta,
  calculateNextStock,
  shouldRestoreStockOnCancel,
} from "../lib/stock-math.js";

test("calculateNextStock trừ tồn kho khi direction = 1", () => {
  assert.equal(calculateNextStock(60, 10, 1), 50);
});

test("calculateNextStock hoàn tồn kho khi direction = -1", () => {
  assert.equal(calculateNextStock(50, 10, -1), 60);
});

test("calculateNextStock không cho tồn kho âm", () => {
  assert.equal(calculateNextStock(3, 10, 1), 0);
});

test("applyManualStockDelta tăng và giảm tồn kho đúng", () => {
  assert.equal(applyManualStockDelta(8, 4), 12);
  assert.equal(applyManualStockDelta(8, -3), 5);
  assert.equal(applyManualStockDelta(2, -10), 0);
});

test("shouldRestoreStockOnCancel chỉ cho hoàn kho khi đơn đã từng trừ kho", () => {
  assert.equal(shouldRestoreStockOnCancel(true), true);
  assert.equal(shouldRestoreStockOnCancel(false), false);
});
