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
