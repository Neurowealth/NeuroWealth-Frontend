import test from "node:test";
import assert from "node:assert/strict";
import { getStrategyHistory, HISTORY_WINDOWS } from "./strategy-history";

const end = new Date("2026-06-30T00:00:00Z");

test("returns one point per day, starting at 100", () => {
  for (const days of HISTORY_WINDOWS) {
    const points = getStrategyHistory(days, end);
    assert.equal(points.length, days);
    assert.equal(points[0].balanced, 100);
    assert.equal(points.at(-1)?.name, "06-30");
  }
});

test("is deterministic and orders strategies by return over a year", () => {
  const points = getStrategyHistory(365, end);
  assert.deepEqual(points, getStrategyHistory(365, end));
  const last = points[points.length - 1];
  assert.ok(last.growth > last.balanced);
  assert.ok(last.balanced > last.conservative);
});
