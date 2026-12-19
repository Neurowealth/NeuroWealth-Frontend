import test from "node:test";
import assert from "node:assert/strict";
import { buildTaxSummary, taxSummaryToCsv } from "./tax-summary";
import type { TransactionHistoryItem } from "./transaction-history";

const item = (over: Partial<TransactionHistoryItem>): TransactionHistoryItem => ({
  id: "1",
  kind: "deposit",
  title: "Deposit confirmed",
  detail: "",
  amount: 100,
  status: "success",
  occurredAt: "2026-02-01T00:00:00Z",
  txHash: null,
  ...over,
});

test("totals completed transactions of the selected year only", () => {
  const summary = buildTaxSummary(
    [
      item({ kind: "withdrawal", amount: -40, occurredAt: "2026-03-01T00:00:00Z" }),
      item({}),
      item({ status: "failed" }),
      item({ occurredAt: "2025-12-31T23:59:59Z" }),
    ],
    2026,
  );
  assert.equal(summary.rows.length, 2);
  assert.equal(summary.totalDeposits, 100);
  assert.equal(summary.totalWithdrawals, 40);
  assert.equal(summary.rows[1].runningDeposits, 100);
});

test("escapes quotes and formula prefixes", () => {
  const csv = taxSummaryToCsv(buildTaxSummary([item({ title: '=cmd "x"' })], 2026));
  assert.ok(csv.includes('"\'=cmd ""x"""'));
});

test("preserves sub-cent deposits and withdrawals in running totals", () => {
  const summary = buildTaxSummary(
    [
      item({ id: "d1", kind: "deposit", amount: 0.004, occurredAt: "2026-01-01T00:00:00Z" }),
      item({ id: "d2", kind: "deposit", amount: 0.004, occurredAt: "2026-01-02T00:00:00Z" }),
      item({ id: "d3", kind: "deposit", amount: 0.004, occurredAt: "2026-01-03T00:00:00Z" }),
      item({ id: "w1", kind: "withdrawal", amount: -0.004, occurredAt: "2026-01-04T00:00:00Z" }),
      item({ id: "w2", kind: "withdrawal", amount: -0.006, occurredAt: "2026-01-05T00:00:00Z" }),
      item({ id: "w3", kind: "withdrawal", amount: -0.0025, occurredAt: "2026-01-06T00:00:00Z" }),
      item({ id: "d4", kind: "deposit", amount: 0.0000001, occurredAt: "2026-01-07T00:00:00Z" }),
    ],
    2026,
  );

  assert.equal(summary.rows[0].runningDeposits, 0.004);
  assert.equal(summary.rows[1].runningDeposits, 0.008);
  assert.equal(summary.rows[2].runningDeposits, 0.012);
  assert.equal(summary.rows[3].runningWithdrawals, 0.004);
  assert.equal(summary.rows[4].runningWithdrawals, 0.01);
  assert.equal(summary.rows[5].runningWithdrawals, 0.0125);
  assert.equal(summary.rows[6].runningDeposits, 0.0120001);
  assert.equal(summary.totalDeposits, 0.0120001);
  assert.equal(summary.totalWithdrawals, 0.0125);

  const csv = taxSummaryToCsv(summary);
  assert.ok(csv.includes('"Total deposits","0.0120001"'));
  assert.ok(csv.includes('"Total withdrawals","0.0125"'));
});
