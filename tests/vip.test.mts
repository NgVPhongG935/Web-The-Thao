import test from "node:test";
import assert from "node:assert/strict";
import {
  getTierPercent,
  resolveTierFromSpend,
  spendUntilNextTier,
} from "../lib/vip/tiers.ts";

test("resolveTierFromSpend theo ngưỡng chi tiêu", () => {
  assert.equal(resolveTierFromSpend(0), "none");
  assert.equal(resolveTierFromSpend(10_999_999), "none");
  assert.equal(resolveTierFromSpend(11_000_000), "member");
  assert.equal(resolveTierFromSpend(15_000_000), "silver");
  assert.equal(resolveTierFromSpend(25_000_000), "gold");
  assert.equal(resolveTierFromSpend(40_000_000), "diamond");
});

test("getTierPercent trả đúng % giảm", () => {
  assert.equal(getTierPercent("none"), 0);
  assert.equal(getTierPercent("member"), 3);
  assert.equal(getTierPercent("diamond"), 20);
});

test("spendUntilNextTier tính số tiền còn thiếu", () => {
  assert.equal(spendUntilNextTier(0, "none"), 11_000_000);
  assert.equal(spendUntilNextTier(11_000_000, "member"), 4_000_000);
  assert.equal(spendUntilNextTier(40_000_000, "diamond"), null);
});
