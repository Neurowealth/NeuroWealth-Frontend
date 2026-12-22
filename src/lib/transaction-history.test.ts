import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

import {
  parseHistoryKind,
  parseHistoryStatus,
  filterAndPaginateHistory,
  transactionHistoryItemsToCsv,
  MOCK_HISTORY_ITEMS,
  type TransactionHistoryItem,
} from "./transaction-history";

test("parseHistoryKind parses valid kinds or defaults to all", () => {
  assert.equal(parseHistoryKind("deposit"), "deposit");
  assert.equal(parseHistoryKind("withdrawal"), "withdrawal");
  assert.equal(parseHistoryKind("rebalance"), "rebalance");
  assert.equal(parseHistoryKind("all"), "all");
  assert.equal(parseHistoryKind(null), "all");
  assert.equal(parseHistoryKind("invalid"), "all");
});

test("parseHistoryStatus parses valid statuses or defaults to all", () => {
  assert.equal(parseHistoryStatus("success"), "success");
  assert.equal(parseHistoryStatus("pending"), "pending");
  assert.equal(parseHistoryStatus("failed"), "failed");
  assert.equal(parseHistoryStatus("all"), "all");
  assert.equal(parseHistoryStatus(null), "all");
  assert.equal(parseHistoryStatus("invalid"), "all");
});

test("filterAndPaginateHistory filters and paginates items", () => {
  const page = filterAndPaginateHistory({
    kind: "all",
    status: "all",
    dateFrom: "",
    dateTo: "",
    page: 1,
    pageSize: 10,
  });

  assert.equal(page.page, 1);
  assert.equal(page.pageSize, 10);
  assert.equal(page.items.length, 10);
  assert.equal(page.total, MOCK_HISTORY_ITEMS.length);
  assert.ok(page.totalPages > 1);
});

test("filterAndPaginateHistory filters by kind deposit", () => {
  const page = filterAndPaginateHistory({
    kind: "deposit",
    status: "all",
    dateFrom: "",
    dateTo: "",
    page: 1,
    pageSize: 50,
  });

  assert.ok(page.items.every((item) => item.kind === "deposit"));
});

test("every generated transaction has title/detail that matches its status", () => {
  const statusKeywords = {
    success: ["confirmed", "executed", "settled", "cleared"],
    pending: ["pending", "awaiting", "queued", "submitted"],
    failed: ["failed", "expired", "timeout"],
  };

  for (const item of MOCK_HISTORY_ITEMS) {
    const lowerTitle = item.title.toLowerCase();
    const lowerDetail = item.detail.toLowerCase();
    const combined = `${lowerTitle} ${lowerDetail}`;

    // Check if the status matches the keywords in title/detail
    const expectedStatus = item.status;
    const matchesStatus = statusKeywords[expectedStatus].some((keyword) =>
      combined.includes(keyword),
    );

    assert.ok(
      matchesStatus,
      `Item ${item.id} has status "${expectedStatus}" but title/detail don't match: "${item.title}" / "${item.detail}"`,
    );
  }
});

test("failed transactions have no transaction hash", () => {
  const failed = MOCK_HISTORY_ITEMS.filter((item) => item.status === "failed");
  assert.ok(failed.length > 0, "Should have some failed transactions in mock data");

  for (const item of failed) {
    assert.equal(
      item.txHash,
      null,
      `Failed transaction ${item.id} should not have a txHash`,
    );
  }
});

test("pending transactions have no transaction hash", () => {
  const pending = MOCK_HISTORY_ITEMS.filter((item) => item.status === "pending");
  assert.ok(pending.length > 0, "Should have some pending transactions in mock data");

  for (const item of pending) {
    assert.equal(
      item.txHash,
      null,
      `Pending transaction ${item.id} should not have a txHash`,
    );
  }
});

test("success transactions have a transaction hash", () => {
  const success = MOCK_HISTORY_ITEMS.filter((item) => item.status === "success");
  assert.ok(success.length > 0, "Should have some successful transactions in mock data");

  for (const item of success) {
    assert.ok(
      item.txHash !== null && item.txHash.length === 64,
      `Success transaction ${item.id} should have a 64-char transaction hash`,
    );
  }
});

test("filterAndPaginateHistory keeps dateTo cutoff at UTC midnight across DST transitions", () => {
  const script = `
    import assert from "node:assert/strict";
    import { filterAndPaginateHistory, MOCK_HISTORY_ITEMS } from "./src/lib/transaction-history.ts";

    // Spring-forward in America/New_York: 2026-03-08T07:00:00Z (2am EST -> 3am EDT).
    // Local setDate() shifts 2026-03-08T00:00Z to 2026-03-08T23:00Z, dropping 23:30Z.
    MOCK_HISTORY_ITEMS.unshift(
      {
        id: "dst-spring-in",
        kind: "deposit",
        title: "Deposit confirmed",
        detail: "DST spring-forward inside day",
        amount: 100,
        status: "success",
        occurredAt: "2026-03-08T23:30:00.000Z",
        txHash: null,
      },
      {
        id: "dst-spring-out",
        kind: "deposit",
        title: "Deposit confirmed",
        detail: "DST spring-forward next day",
        amount: 100,
        status: "success",
        occurredAt: "2026-03-09T00:00:00.000Z",
        txHash: null,
      },
      // Fall-back in America/New_York: 2026-11-01T06:00:00Z (2am EDT -> 1am EST).
      // Local setDate() shifts 2026-11-01T00:00Z to 2026-11-02T01:00Z, wrongly including 00:30Z.
      {
        id: "dst-fall-in",
        kind: "deposit",
        title: "Deposit confirmed",
        detail: "DST fall-back inside day",
        amount: 100,
        status: "success",
        occurredAt: "2026-11-01T23:30:00.000Z",
        txHash: null,
      },
      {
        id: "dst-fall-out",
        kind: "deposit",
        title: "Deposit confirmed",
        detail: "DST fall-back next day",
        amount: 100,
        status: "success",
        occurredAt: "2026-11-02T00:30:00.000Z",
        txHash: null,
      },
    );

    const springIds = filterAndPaginateHistory({
      kind: "all",
      status: "all",
      dateFrom: "2026-03-08",
      dateTo: "2026-03-08",
      page: 1,
      pageSize: 100,
    }).items.map((item) => item.id);

    assert.ok(springIds.includes("dst-spring-in"), "should include 23:30Z on spring-forward day");
    assert.ok(!springIds.includes("dst-spring-out"), "should exclude 00:00Z next day");

    const fallIds = filterAndPaginateHistory({
      kind: "all",
      status: "all",
      dateFrom: "2026-11-01",
      dateTo: "2026-11-01",
      page: 1,
      pageSize: 100,
    }).items.map((item) => item.id);

    assert.ok(fallIds.includes("dst-fall-in"), "should include 23:30Z on fall-back day");
    assert.ok(!fallIds.includes("dst-fall-out"), "should exclude 00:30Z next day");
  `;

  execFileSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", script], {
    cwd: process.cwd(),
    env: { ...process.env, TZ: "America/New_York" },
    stdio: "pipe",
  });
});

test("transactionHistoryItemsToCsv writes a header and one row per item", () => {
  const items: TransactionHistoryItem[] = [
    {
      id: "t01",
      kind: "deposit",
      title: "Deposit confirmed",
      detail: "...",
      amount: 125.5,
      status: "success",
      occurredAt: "2026-01-02T03:04:05.000Z",
      txHash: "abc123",
    },
  ];

  const csv = transactionHistoryItemsToCsv(items);
  const lines = csv.split("\r\n");

  assert.equal(lines[0], '"Date (UTC)","Type","Amount","Status","Reference"');
  assert.equal(lines[1], '"2026-01-02T03:04:05.000Z","deposit","125.5","success","abc123"');
  assert.equal(lines.length, 2);
});

test("transactionHistoryItemsToCsv blanks the amount and reference when absent", () => {
  const items: TransactionHistoryItem[] = [
    {
      id: "t02",
      kind: "withdrawal",
      title: "Withdrawal pending",
      detail: "...",
      amount: null,
      status: "pending",
      occurredAt: "2026-02-01T00:00:00.000Z",
      txHash: null,
    },
  ];

  const csv = transactionHistoryItemsToCsv(items);
  assert.equal(csv.split("\r\n")[1], '"2026-02-01T00:00:00.000Z","withdrawal","","pending",""');
});

test("transactionHistoryItemsToCsv neutralises a formula-looking title field", () => {
  const items: TransactionHistoryItem[] = [
    {
      id: "t03",
      kind: "deposit",
      title: "=cmd",
      detail: "...",
      amount: 10,
      status: "success",
      occurredAt: "2026-03-01T00:00:00.000Z",
      txHash: "=cmd",
    },
  ];

  const csv = transactionHistoryItemsToCsv(items);
  assert.match(csv, /"'=cmd"/);
});
