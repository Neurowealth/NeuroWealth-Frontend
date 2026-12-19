import assert from "node:assert/strict";
import test from "node:test";
import React, { createElement } from "react";
import "@/test-utils/jsdom-setup";
import { cleanup, render, waitFor } from "@testing-library/react";
import { I18nProvider } from "@/contexts/I18nContext";
import { SandboxProvider } from "@/contexts/SandboxContext";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import HistoryPage from "./page";

Object.assign(globalThis, { React });

function renderHistoryPage(scenario: "success" | "empty" | "partial-failure" | "timeout") {
  process.env.NEXT_PUBLIC_ENABLE_DASHBOARD_SANDBOX = "true";
  window.localStorage.setItem(
    STORAGE_KEYS.SANDBOX_SCENARIOS,
    JSON.stringify({
      portfolio: "success",
      history: scenario,
      transactions: "success",
      notifications: "success",
    }),
  );

  return render(
    createElement(
      I18nProvider,
      null,
      createElement(SandboxProvider, null, createElement(HistoryPage)),
    ),
  );
}

test("partial-failure sandbox scenario keeps TransactionHistory visible alongside warning (#1488)", async (t) => {
  t.after(cleanup);
  t.after(() => window.localStorage.removeItem(STORAGE_KEYS.SANDBOX_SCENARIOS));

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        success: true,
        data: {
          items: [
            {
              id: "hist-001",
              kind: "deposit",
              title: "Deposit confirmed",
              detail: "USDC deposited",
              amount: 500,
              status: "success",
              occurredAt: "2026-03-25T00:00:00.000Z",
              txHash: null,
            },
          ],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    )) as typeof fetch;

  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const view = renderHistoryPage("partial-failure");

  await waitFor(() => {
    assert.ok(
      view.getByText("Some transaction data could not be loaded. Showing partial results."),
    );
    assert.ok(view.getAllByText("Deposit confirmed").length > 0);
  });

  assert.equal(view.queryByText("Failed to load transaction history"), null);
});

test("empty sandbox scenario links deposit CTA directly to transaction deposit form (#1489)", async (t) => {
  t.after(cleanup);
  t.after(() => window.localStorage.removeItem(STORAGE_KEYS.SANDBOX_SCENARIOS));

  const view = renderHistoryPage("empty");

  const link = await waitFor(() => view.getByRole("link", { name: "Make a deposit" }));
  assert.equal(link.getAttribute("href"), "/dashboard/transactions?kind=deposit");
});
