import "@/test-utils/jsdom-setup";
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { cleanup, render, within } from "@testing-library/react";
import { I18nProvider } from "@/contexts/I18nContext";
import type { Transaction } from "@/types";
import DashboardOverview from "./DashboardOverview";

Object.assign(globalThis, { React });
test.afterEach(cleanup);

test("DashboardOverview shows empty portfolio widgets and disabled wallet actions", () => {
  const view = render(<I18nProvider><DashboardOverview /></I18nProvider>);

  const summary = within(view.getByRole("region", { name: /portfolio summary/i }));
  assert.equal(summary.getAllByText("$0.00").length, 2);
  assert.equal(summary.getAllByText(/no funds deposited/i).length, 4);
  assert.ok(view.getByText(/no allocation data/i));
  assert.ok(view.getByText(/no activity yet/i));
  assert.ok(view.getByRole("button", { name: /^deposit$/i }).hasAttribute("disabled"));
  assert.ok(view.getByRole("button", { name: /^withdraw$/i }).hasAttribute("disabled"));
});

test("DashboardOverview renders a funded portfolio and limits recent transactions to five", () => {
  const transactions: Transaction[] = Array.from({ length: 6 }, (_, index) => ({
    id: String(index),
    description: `Transaction ${index + 1}`,
    type: index === 0 ? "withdrawal" : "deposit",
    status: index === 0 ? "pending" : "confirmed",
    amount: 25,
    timestamp: 1_700_000_000_000,
  }));
  const view = render(
    <I18nProvider>
      <DashboardOverview
        summary={{ totalBalance: 1234, totalYield: 25, currentApy: 4.5, strategy: "balanced", lastUpdated: 0 }}
        transactions={transactions}
      />
    </I18nProvider>,
  );

  assert.ok(view.getByText("Balanced"));
  assert.deepEqual(view.getAllByRole("progressbar").map((bar) => bar.getAttribute("aria-valuenow")), ["60", "30", "10"]);
  const activity = within(view.getByRole("region", { name: /recent activity/i }));
  assert.ok(activity.getByText(/[-−]\$25\.00/));
  assert.ok(activity.getByText("pending"));
  assert.ok(activity.getByText("Transaction 5"));
  assert.equal(activity.queryByText("Transaction 6"), null);
});
