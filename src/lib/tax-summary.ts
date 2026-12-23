import type { TransactionHistoryItem } from "@/lib/transaction-history";
import { toCsv } from "@/lib/csv";

export interface TaxSummary {
  year: number;
  rows: (TransactionHistoryItem & { runningDeposits: number; runningWithdrawals: number })[];
  totalDeposits: number;
  totalWithdrawals: number;
}

// Stellar assets support up to 7 decimal places (stroops).
const ASSET_SCALE = 1e7;
const toAssetUnits = (value: number) => Math.round(value * ASSET_SCALE);
const fromAssetUnits = (units: number) => units / ASSET_SCALE;

/** Completed transactions of one UTC calendar year, oldest first, with running totals. */
export function buildTaxSummary(items: TransactionHistoryItem[], year: number): TaxSummary {
  let depositsUnits = 0;
  let withdrawalsUnits = 0;
  const rows = items
    .filter((item) => item.status === "success" && new Date(item.occurredAt).getUTCFullYear() === year)
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt))
    .map((item) => {
      const amountUnits = toAssetUnits(Math.abs(item.amount ?? 0));
      if (item.kind === "deposit") depositsUnits += amountUnits;
      if (item.kind === "withdrawal") withdrawalsUnits += amountUnits;
      return {
        ...item,
        runningDeposits: fromAssetUnits(depositsUnits),
        runningWithdrawals: fromAssetUnits(withdrawalsUnits),
      };
    });
  return {
    year,
    rows,
    totalDeposits: fromAssetUnits(depositsUnits),
    totalWithdrawals: fromAssetUnits(withdrawalsUnits),
  };
}

export function taxSummaryToCsv(summary: TaxSummary): string {
  const lines: (string | number)[][] = [
    ["Date (UTC)", "Type", "Description", "Amount", "Cumulative deposits", "Cumulative withdrawals", "Transaction hash"],
    ...summary.rows.map((row) => [
      row.occurredAt,
      row.kind,
      row.title,
      row.amount === null ? "" : Math.abs(row.amount),
      row.runningDeposits,
      row.runningWithdrawals,
      row.txHash ?? "",
    ]),
    [],
    ["Tax year", summary.year],
    ["Total deposits", summary.totalDeposits],
    ["Total withdrawals", summary.totalWithdrawals],
    ["Realized yield", "Not available from transaction history"],
    ["Note", "Summary for your accountant. Not a tax form."],
  ];
  return toCsv(lines);
}
