import "@/test-utils/jsdom-setup";

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import React from "react";
import { cleanup, render, waitFor } from "@testing-library/react";
import { I18nProvider } from "@/contexts/I18nContext";
import { MOCK_HISTORY_ITEMS } from "@/lib/transaction-history";
import { TransactionHistory } from "./TransactionHistory";

Object.assign(globalThis, { React });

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
