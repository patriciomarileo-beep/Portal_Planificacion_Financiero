import assert from "node:assert/strict";
import { test } from "node:test";
import { onlineComparison, rmComparison } from "../app/market/executive/retail-comparison-data";

test("online gap uses matching quarters and percentage-point subtraction", () => {
  const all = onlineComparison();
  assert.equal(all.length, 10);
  assert.deepEqual(all.at(-1), { period: "2T26", apparelFootwear: 18.4, totalRetail: 24.4, gap: -6 });
  assert.deepEqual(onlineComparison(4).map(point => point.period), ["3T25", "4T25", "1T26", "2T26"]);
});

test("RM comparison aligns categories and flags the provisional July observation", () => {
  const footwear = rmComparison("footwear");
  assert.equal(footwear.length, 7);
  assert.deepEqual(footwear.at(-1), { period: "Jul26", totalStores: 13.4, comparableStores: 9.4, gap: -4, provisional: true });
  assert.equal(footwear.slice(0, -1).every(point => !point.provisional), true);
  assert.deepEqual(rmComparison("apparel", 3).map(point => point.period), ["May26", "Jun26", "Jul26"]);
});

