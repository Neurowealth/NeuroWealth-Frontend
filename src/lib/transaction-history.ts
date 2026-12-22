import { toCsv } from "@/lib/csv";

export type HistoryKind = "deposit" | "withdrawal" | "rebalance";
export type HistoryStatus = "success" | "pending" | "failed";

export interface TransactionHistoryItem {
  id: string;
  kind: HistoryKind;
  title: string;
  detail: string;
  amount: number | null;
  status: HistoryStatus;
  occurredAt: string;
  txHash: string | null;
}

export interface TransactionHistoryFilter {
  kind: HistoryKind | "all";
  status: HistoryStatus | "all";
  dateFrom: string;
  dateTo: string;
  page: number;
  pageSize: number;
}

export interface TransactionHistoryPage {
  items: TransactionHistoryItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// 64-char hex Stellar transaction hashes (mock)
const MOCK_TX_HASHES: Record<string, string> = {
  t01: "a1b2c3d4e5f67890123456789012345678901234567890abcdef1234567890ab",
  t02: "b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef12345678",
  t03: "c3d4e5f678901234567890abcdef1234567890abcdef1234567890abcdef1234",
  t04: "d4e5f6789012345678901234567890abcdef1234567890abcdef1234567890cd",
  t05: "e5f6789012345678901234567890abcdef1234567890abcdef1234567890abcd",
  t06: "f678901234567890abcdef1234567890abcdef1234567890abcdef1234567890",
  t07: "0123456789abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
  t08: "1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
  t09: "2345678901abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
  t10: "345678901abcdef1234567890abcdef1234567890abcdef1234567890abcdef1",
  t11: "45678901abcdef1234567890abcdef1234567890abcdef1234567890abcdef12",
  t12: "5678901abcdef1234567890abcdef1234567890abcdef1234567890abcdef123",
  t13: "678901abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234",
  t14: "78901abcdef1234567890abcdef1234567890abcdef1234567890abcdef12345",
  t15: "8901abcdef1234567890abcdef1234567890abcdef1234567890abcdef123456",
  t16: "901abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567",
};

const HISTORY_TEMPLATES: { kind: HistoryKind; title: string; detail: string; status: HistoryStatus }[] = [
  { kind: "deposit", title: "Deposit confirmed", detail: "USDC deposited from Freighter wallet and routed to Balanced strategy.", status: "success" },
  { kind: "rebalance", title: "Auto-rebalance executed", detail: "Capital shifted from reserve into Blend lending after rate improvement.", status: "success" },
  { kind: "withdrawal", title: "Withdrawal confirmed", detail: "Liquidity released and settled to destination wallet.", status: "success" },
  { kind: "deposit", title: "Deposit pending", detail: "Transaction submitted, awaiting Stellar network confirmation.", status: "pending" },
  { kind: "withdrawal", title: "Withdrawal failed", detail: "Treasury liquidity changed mid-flight. Please retry with updated amount.", status: "failed" },
  { kind: "deposit", title: "Deposit confirmed", detail: "USDC deposited and allocated to Stellar DEX LP position.", status: "success" },
  { kind: "rebalance", title: "Auto-rebalance executed", detail: "Reserve topped up from DEX LP as APY spread narrowed.", status: "success" },
  { kind: "withdrawal", title: "Withdrawal confirmed", detail: "Scheduled withdrawal settled to Freighter destination wallet.", status: "success" },
  { kind: "deposit", title: "Deposit confirmed", detail: "Lump-sum deposit split across Blend lending and DEX liquidity.", status: "success" },
  { kind: "rebalance", title: "Rebalance pending", detail: "Triggered by strategy drift; awaiting on-chain settlement.", status: "pending" },
  { kind: "deposit", title: "Deposit confirmed", detail: "Small top-up deposited into protected reserve buffer.", status: "success" },
  { kind: "withdrawal", title: "Withdrawal confirmed", detail: "Emergency liquidity withdrawn after manual request.", status: "success" },
  { kind: "deposit", title: "Deposit failed", detail: "Network fee estimate expired before submission. Refresh and retry.", status: "failed" },
  { kind: "rebalance", title: "Auto-rebalance executed", detail: "Monthly strategy review triggered reallocation to growth positions.", status: "success" },
  { kind: "withdrawal", title: "Withdrawal confirmed", detail: "Profit-taking withdrawal cleared same-day.", status: "success" },
  { kind: "deposit", title: "Deposit confirmed", detail: "DCA deposit routed into Blend USDC lending pool.", status: "success" },
  { kind: "rebalance", title: "Auto-rebalance executed", detail: "AQUA rewards reinvested into primary lending position.", status: "success" },
  { kind: "withdrawal", title: "Withdrawal pending", detail: "Queued for same-day settlement; liquidity being freed.", status: "pending" },
  { kind: "deposit", title: "Deposit confirmed", detail: "Initial portfolio deposit routed to Balanced strategy.", status: "success" },
  { kind: "withdrawal", title: "Withdrawal confirmed", detail: "Standard withdrawal settled to Stellar destination wallet.", status: "success" },
  { kind: "rebalance", title: "Auto-rebalance executed", detail: "Quarterly rebalance to maintain Balanced strategy drift limits.", status: "success" },
  { kind: "deposit", title: "Deposit failed", detail: "Wallet signature timed out. Funds were not debited — safe to retry.", status: "failed" },
];

const TX_HASH_KEYS = ["t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09", "t10", "t11", "t12", "t13", "t14", "t15", "t16"];

function generateHistoryItems(count: number): TransactionHistoryItem[] {
  const items: TransactionHistoryItem[] = [];
  const amounts = [null, 200, 500, 750, 1200, 1500, 2400, 2500, 3000, 3300, 4200, 5000, 6500, 8500, 8800, 12000, 20000];
  const baseDate = new Date("2026-03-25T00:00:00.000Z");

  for (let i = 0; i < count; i++) {
    const tmpl = HISTORY_TEMPLATES[i % HISTORY_TEMPLATES.length];
    const date = new Date(baseDate.getTime() - i * 4 * 60 * 60 * 1000);
    const rawAmount = amounts[i % amounts.length];
    const amount = tmpl.kind === "withdrawal" ? (rawAmount != null ? -rawAmount : null) : rawAmount;
    const status = tmpl.status;
    const hasTx = status === "success";
    const txKey = TX_HASH_KEYS[i % TX_HASH_KEYS.length];

    items.push({
      id: `hist-${String(i + 1).padStart(3, "0")}`,
      kind: tmpl.kind,
      title: tmpl.title,
      detail: tmpl.detail,
      amount,
      status,
      occurredAt: date.toISOString(),
      txHash: hasTx ? MOCK_TX_HASHES[txKey] : null,
    });
  }

  return items;
}

export const MOCK_HISTORY_ITEMS: TransactionHistoryItem[] = generateHistoryItems(150);

/** CSV export of transaction history rows: date, kind, amount, status, reference. */
export function transactionHistoryItemsToCsv(items: TransactionHistoryItem[]): string {
  const lines: (string | number)[][] = [
    ["Date (UTC)", "Type", "Amount", "Status", "Reference"],
    ...items.map((item) => [
      item.occurredAt,
      item.kind,
      item.amount === null ? "" : item.amount,
      item.status,
      item.txHash ?? "",
    ]),
  ];
  return toCsv(lines);
}

export function parseHistoryKind(value: string | null): HistoryKind | "all" {
  if (value === "deposit" || value === "withdrawal" || value === "rebalance") {
    return value;
  }
  return "all";
}

export function parseHistoryStatus(value: string | null): HistoryStatus | "all" {
  if (value === "success" || value === "pending" || value === "failed") {
    return value;
  }
  return "all";
}

export function filterAndPaginateHistory(
  filter: TransactionHistoryFilter,
): TransactionHistoryPage {
  let items = MOCK_HISTORY_ITEMS.slice();

  if (filter.kind !== "all") {
    items = items.filter((item) => item.kind === filter.kind);
  }

  if (filter.status !== "all") {
    items = items.filter((item) => item.status === filter.status);
  }

  if (filter.dateFrom) {
    const from = new Date(filter.dateFrom).getTime();
    items = items.filter((item) => new Date(item.occurredAt).getTime() >= from);
  }

  if (filter.dateTo) {
    // include the full dateTo day in UTC regardless of host timezone or DST
    const to = new Date(filter.dateTo);
    to.setUTCDate(to.getUTCDate() + 1);
    items = items.filter((item) => new Date(item.occurredAt).getTime() < to.getTime());
  }

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / filter.pageSize));
  const clampedPage = Math.min(Math.max(1, filter.page), totalPages);
  const start = (clampedPage - 1) * filter.pageSize;
  const pageItems = items.slice(start, start + filter.pageSize);

  return {
    items: pageItems,
    total,
    page: clampedPage,
    pageSize: filter.pageSize,
    totalPages,
  };
}
