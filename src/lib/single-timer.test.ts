import assert from "node:assert/strict";
import test from "node:test";

import { createSingleTimer } from "@/lib/single-timer";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test("a later schedule supersedes the earlier one", async () => {
  const timer = createSingleTimer();
  const fired: string[] = [];
  timer.schedule(() => fired.push("first"), 5);
  timer.schedule(() => fired.push("second"), 10);
  await wait(30);
  assert.deepEqual(fired, ["second"]);
});

test("cancel stops the pending callback", async () => {
  const timer = createSingleTimer();
  let fired = false;
  timer.schedule(() => (fired = true), 5);
  timer.cancel();
  await wait(20);
  assert.equal(fired, false);
});
