import type { TransactionHistoryItem } from "@/lib/transaction-history";

export interface TaxSummary {
  year: number;
  rows: (TransactionHistoryItem & { runningDeposits: number; runningWithdrawals: number })[];
  totalDeposits: number;
  totalWithdrawals: number;
}

const round = (value: number) => Math.round(value * 100) / 100;

/** Completed transactions of one UTC calendar year, oldest first, with running totals. */
export function buildTaxSummary(items: TransactionHistoryItem[], year: number): TaxSummary {
  let deposits = 0;
  let withdrawals = 0;
  const rows = items
    .filter((item) => item.status === "success" && new Date(item.occurredAt).getUTCFullYear() === year)
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt))
    .map((item) => {
      const amount = Math.abs(item.amount ?? 0);
      if (item.kind === "deposit") deposits = round(deposits + amount);
      if (item.kind === "withdrawal") withdrawals = round(withdrawals + amount);
      return { ...item, runningDeposits: deposits, runningWithdrawals: withdrawals };
    });
  return { year, rows, totalDeposits: deposits, totalWithdrawals: withdrawals };
}

/** Quote for CSV and neutralise spreadsheet formulas. */
function cell(value: string | number): string {
  const text = String(value);
  const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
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
  return lines.map((line) => line.map(cell).join(",")).join("\r\n");
}
