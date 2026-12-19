import assert from "node:assert/strict";
import test from "node:test";

import { nextTabIndex } from "@/lib/tab-keys";

test("arrow keys move and wrap", () => {
  assert.equal(nextTabIndex("ArrowRight", 0, 2), 1);
  assert.equal(nextTabIndex("ArrowRight", 1, 2), 0);
  assert.equal(nextTabIndex("ArrowLeft", 0, 2), 1);
});

test("Home and End jump to the ends", () => {
  assert.equal(nextTabIndex("Home", 2, 3), 0);
  assert.equal(nextTabIndex("End", 0, 3), 2);
});

test("other keys are left alone", () => {
  assert.equal(nextTabIndex("Tab", 0, 2), null);
  assert.equal(nextTabIndex("ArrowRight", 0, 0), null);
});
