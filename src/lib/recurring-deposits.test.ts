import test from "node:test";
import assert from "node:assert/strict";
import "@/test-utils/jsdom-setup";
import {
  addRecurringDeposit,
  loadRecurringDeposits,
  nextRunDate,
  removeRecurringDeposit,
} from "./recurring-deposits";

test("advances by a week, or a month clamped to its end", () => {
  const jan31 = new Date("2026-01-31T12:00:00Z");
  assert.equal(nextRunDate(jan31, "weekly").toISOString(), "2026-02-07T12:00:00.000Z");
  assert.equal(nextRunDate(jan31, "monthly").toISOString(), "2026-02-28T12:00:00.000Z");
});

test("adds once per reference and removes", () => {
  localStorage.clear();
  addRecurringDeposit("ref-1", 50, "weekly");
  addRecurringDeposit("ref-1", 50, "weekly");
  assert.equal(loadRecurringDeposits().length, 1);
  assert.deepEqual(removeRecurringDeposit("ref-1"), []);
});
