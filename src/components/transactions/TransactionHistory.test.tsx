import "@/test-utils/jsdom-setup";

import assert from "node:assert/strict";
import test, { afterEach, describe, it } from "node:test";
import React, { createElement } from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { I18nProvider } from "@/contexts/I18nContext";
import { MOCK_HISTORY_ITEMS } from "@/lib/transaction-history";
import { TransactionHistory } from "./TransactionHistory";

Object.assign(globalThis, { React });

const MOCK_PAGE_RESPONSE = {
  items: [
    {
      id: "hist-001",
      kind: "deposit" as const,
      title: "Deposit confirmed",
      detail: "USDC deposited from Freighter wallet",
      amount: 1200,
      status: "success" as const,
      occurredAt: "2026-03-25T00:00:00.000Z",
      txHash: "a1b2c3d4e5f67890123456789012345678901234567890abcdef1234567890ab",
    },
  ],
  total: 25,
  page: 1,
  pageSize: 10,
  totalPages: 3,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function renderTransactionHistory() {
  return render(createElement(I18nProvider, null, createElement(TransactionHistory)));
}

test("clears stale transaction history results and pagination when a filter request fails (#1472)", async (t) => {
  t.after(cleanup);

  const originalFetch = globalThis.fetch;
  let callCount = 0;

  globalThis.fetch = (async () => {
    callCount += 1;
    if (callCount === 1) {
      return jsonResponse({ success: true, data: MOCK_PAGE_RESPONSE });
    }
    return jsonResponse(
      {
        success: false,
        error: { code: "SERVICE_UNAVAILABLE", message: "Backend unavailable" },
      },
      503,
    );
  }) as typeof fetch;

  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const view = renderTransactionHistory();

  // Initial load succeeds: table row and pagination are visible
  await waitFor(() => {
    assert.ok(view.getAllByText("Deposit confirmed").length > 0);
    assert.ok(view.getByRole("navigation", { name: "Pagination" }));
  });

  // Change filter to Deposits -> second request fails
  fireEvent.click(view.getByRole("button", { name: "Deposits" }));

  await waitFor(() => {
    const alert = view.getByRole("alert");
    assert.ok(alert.textContent?.includes("Backend unavailable"));
  });

  // Stale rows and pagination must be hidden after failure
  assert.equal(view.queryByText("Deposit confirmed"), null);
  assert.equal(view.queryByRole("navigation", { name: "Pagination" }), null);
});

test("validates reversed date ranges inline, skips invalid request, and allows equal dates (#1473)", async (t) => {
  t.after(cleanup);

  const originalFetch = globalThis.fetch;
  const requestedUrls: string[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requestedUrls.push(String(input));
    return jsonResponse({ success: true, data: MOCK_PAGE_RESPONSE });
  }) as typeof fetch;

  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const view = renderTransactionHistory();

  await waitFor(() => {
    assert.equal(requestedUrls.length, 1);
  });

  const fromInput = view.getByLabelText("From date");
  const toInput = view.getByLabelText("To date");

  // Set valid fromDate
  fireEvent.change(fromInput, { target: { value: "2026-03-10" } });
  await waitFor(() => {
    assert.equal(requestedUrls.length, 2);
  });

  // Set reversed toDate (< fromDate) -> inline error shown, request skipped
  fireEvent.change(toInput, { target: { value: "2026-03-05" } });

  await waitFor(() => {
    const alert = view.getByRole("alert");
    assert.equal(alert.textContent, "From date must be on or before To date.");
  });
  assert.equal(fromInput.getAttribute("aria-invalid"), "true");
  assert.equal(toInput.getAttribute("aria-invalid"), "true");
  assert.equal(requestedUrls.length, 2, "reversed date range must not trigger a fetch");

  // Set equal dates (dateFrom === dateTo) -> error clears and request is sent
  fireEvent.change(toInput, { target: { value: "2026-03-10" } });

  await waitFor(() => {
    assert.equal(requestedUrls.length, 3);
  });
  assert.equal(view.queryByText("From date must be on or before To date."), null);
  assert.equal(fromInput.getAttribute("aria-invalid"), null);
  assert.equal(toInput.getAttribute("aria-invalid"), null);
});

const originalFetch = globalThis.fetch;
const originalNetwork = process.env.NEXT_PUBLIC_STELLAR_NETWORK;
const txHash = MOCK_HISTORY_ITEMS[0].txHash;
assert.ok(txHash);

function renderHistory() {
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        success: true,
        data: {
          items: [MOCK_HISTORY_ITEMS[0]],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );

  return render(
    <I18nProvider>
      <TransactionHistory />
    </I18nProvider>,
  );
}

describe("TransactionHistory explorer links", () => {
  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
    if (originalNetwork === undefined) {
      delete process.env.NEXT_PUBLIC_STELLAR_NETWORK;
    } else {
      process.env.NEXT_PUBLIC_STELLAR_NETWORK = originalNetwork;
    }
  });

  for (const [network, explorerNetwork] of [
    ["testnet", "testnet"],
    ["mainnet", "public"],
  ] as const) {
    it(`uses ${network} explorer links in desktop and mobile layouts`, async () => {
      process.env.NEXT_PUBLIC_STELLAR_NETWORK = network;
      const view = renderHistory();
      const expectedUrl =
        `https://stellar.expert/explorer/${explorerNetwork}/tx/${txHash}`;

      await waitFor(() => {
        const links = Array.from(
          view.container.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]'),
        );
        assert.equal(links.length, 2);
        assert.deepEqual(
          links.map((link) => link.href),
          [expectedUrl, expectedUrl],
        );
      });
    });
  }
});
