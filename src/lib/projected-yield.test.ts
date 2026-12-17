import test from "node:test";
import assert from "node:assert/strict";
import { projectAnnualYield } from "./projected-yield";

test("applies the APY range to the balance", () => {
  assert.deepEqual(projectAnnualYield(1000, 7, 10), { min: 70, max: 100 });
});

test("treats invalid balances as zero", () => {
  assert.deepEqual(projectAnnualYield(-5, 7, 10), { min: 0, max: 0 });
  assert.deepEqual(projectAnnualYield(NaN, 7, 10), { min: 0, max: 0 });
});
