import test from "node:test";
import assert from "node:assert/strict";
import "@/test-utils/jsdom-setup";
import { loadCadenceOverride, saveCadenceOverride } from "./rebalance-schedule";

test("stores and clears the override, ignoring unknown values", () => {
  localStorage.clear();
  assert.equal(loadCadenceOverride(), null);
  saveCadenceOverride("daily");
  assert.equal(loadCadenceOverride(), "daily");
  saveCadenceOverride(null);
  assert.equal(loadCadenceOverride(), null);
  localStorage.setItem("nw_rebalance_cadence", "hourly");
  assert.equal(loadCadenceOverride(), null);
});
