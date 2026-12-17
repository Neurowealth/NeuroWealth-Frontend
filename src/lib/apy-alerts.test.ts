import test from "node:test";
import assert from "node:assert/strict";
import { buildApyAlert } from "./apy-alerts";
import { DEFAULT_PREFERENCES } from "./mock-preferences";

const enabled = { ...DEFAULT_PREFERENCES, apyAlert: { enabled: true, threshold: 8 } };
const now = new Date("2026-03-01T10:00:00Z");

test("raises an alert only below the threshold", () => {
  assert.equal(buildApyAlert(7.5, enabled, now)?.id, "apy-alert-2026-03-01-8");
  assert.equal(buildApyAlert(8, enabled, now), null);
});

test("respects the alert and in-app toggles", () => {
  assert.equal(buildApyAlert(1, DEFAULT_PREFERENCES, now), null);
  assert.equal(
    buildApyAlert(1, { ...enabled, channels: { ...enabled.channels, inApp: false } }, now),
    null,
  );
});
