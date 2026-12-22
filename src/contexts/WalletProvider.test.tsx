/**
 * WalletProvider state-machine tests (#1358).
 *
 * Covers the three surfaces the provider owns and consumers depend on:
 *   1. connect / disconnect transitions
 *   2. restore-on-mount effect (isRestoring termination + reconnect)
 *   3. network-mismatch status
 *
 * Pattern matches the provider consumers' tests (node:test + jsdom + createRoot).
 * Stub Horizon account queries so provider transitions are deterministic.
 */

import "@/test-utils/jsdom-setup";

import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { Horizon } from "@stellar/stellar-sdk";
import React, { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

import {
  WalletProvider,
  useWallet,
  useWalletConfig,
  type WalletContextState,
} from "./WalletProvider";
import {
  FREIGHTER_ID,
  freighterAPI,
  kit,
  resetKitInstance,
} from "@/lib/stellar-wallet-kit";
import {
  clearPersistedWalletState,
  persistWalletState,
  readPersistedWalletState,
} from "@/lib/wallet-persistence";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const TEST_PK =
  "GCKFBEIYTKP4LL6BRC2CKM6V5GU4DZWXG6ULPYDLY3PCMQNJ7TS5C53Q";
const NETWORK = "Test SDF Network ; September 2015";
const HORIZON = "https://127.0.0.1:9";

let latest: WalletContextState | undefined;
let latestConfig: ReturnType<typeof useWalletConfig>;

function Probe() {
  latest = useWallet();
  latestConfig = useWalletConfig();
  return <span>probe</span>;
}

function renderProvider(root: Root) {
  act(() => {
    root.render(
      <WalletProvider horizonUrl={HORIZON} network={NETWORK}>
        <Probe />
      </WalletProvider>,
    );
  });
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
  });
}

function mockKit(opts?: { address?: string; onSelected?: () => void }) {
  resetKitInstance();
  const instance = kit();
  const address = opts?.address ?? TEST_PK;
  const patched = instance as unknown as {
    openModal: (args: {
      onWalletSelected: (option: { id: string; name: string }) => Promise<void>;
    }) => Promise<void>;
    setWallet: (id: string) => void;
    getAddress: () => Promise<{ address: string }>;
    disconnect: () => Promise<void>;
  };
  patched.openModal = async ({ onWalletSelected }) => {
    opts?.onSelected?.();
    await onWalletSelected({ id: FREIGHTER_ID, name: "Freighter" });
  };
  patched.setWallet = () => {};
  patched.getAddress = async () => ({ address });
  patched.disconnect = async () => {};
  return instance;
}

const originalAccounts = Horizon.Server.prototype.accounts;
const originalPassphrase = freighterAPI.getFreighterNetworkPassphrase;

test.beforeEach(() => {
  freighterAPI.getFreighterNetworkPassphrase = async () => NETWORK;
  mock.method(Horizon.Server.prototype, "accounts", function (this: Horizon.Server) {
    const builder = originalAccounts.call(this);
    mock.method(builder, "call", async () => ({ balances: [] }));
    return builder;
  });
});

test.afterEach(async () => {
  mock.restoreAll();
  freighterAPI.getFreighterNetworkPassphrase = originalPassphrase;
  clearPersistedWalletState();
  resetKitInstance();
  await flush();
});

test("useWallet outside WalletProvider returns the disconnected fallback", () => {
  let fallback: WalletContextState | undefined;

  function OutsideProbe() {
    fallback = useWallet();
    return null;
  }

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    act(() => {
      root.render(createElement(OutsideProbe));
    });

    assert.equal(fallback?.available, false);
    assert.equal(fallback?.connected, false);
    assert.equal(fallback?.isRestoring, false);
    assert.equal(fallback?.publicKey, undefined);
    assert.equal(fallback?.networkStatus.hasMismatch, false);
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});

test("restore-on-mount: no persisted state flips isRestoring to false and stays disconnected", async () => {
  mockKit();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    renderProvider(root);
    assert.equal(latest?.isRestoring, true);
    assert.equal(latest?.connected, false);

    await flush();
    await flush();

    assert.equal(latest?.isRestoring, false);
    assert.equal(latest?.connected, false);
    assert.equal(latest?.publicKey, undefined);
    assert.equal(readPersistedWalletState(), null);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

test("restore-on-mount: matching persisted wallet reconnects and loads balances", async () => {
  mockKit({ address: TEST_PK });
  persistWalletState({
    connected: true,
    providerId: FREIGHTER_ID,
    publicKey: TEST_PK,
    displayName: "Freighter",
    networkPassphrase: NETWORK,
  });

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    renderProvider(root);
    await flush();
    await flush();

    assert.equal(latest?.isRestoring, false);
    assert.equal(latest?.connected, true);
    assert.equal(latest?.publicKey, TEST_PK);
    assert.equal(latest?.walletName, "Freighter");
    assert.equal(latest?.walletProviderId, FREIGHTER_ID);
    assert.ok(Array.isArray(latest?.balances));
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

test("restore-on-mount: kit address mismatch drops persistence and stays disconnected", async () => {
  mockKit({ address: "GBADADDRESS000000000000000000000000000000000000000000000" });
  persistWalletState({
    connected: true,
    providerId: FREIGHTER_ID,
    publicKey: TEST_PK,
    displayName: "Freighter",
    networkPassphrase: NETWORK,
  });

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    renderProvider(root);
    await flush();
    await flush();

    assert.equal(latest?.isRestoring, false);
    assert.equal(latest?.connected, false);
    assert.equal(latest?.publicKey, undefined);
    assert.equal(readPersistedWalletState(), null);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

test("connect then disconnect flips connected, publicKey, and persisted state", async () => {
  mockKit();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    renderProvider(root);
    await flush();

    await act(async () => {
      await latest!.connect();
    });

    assert.equal(latest?.connected, true);
    assert.equal(latest?.publicKey, TEST_PK);
    assert.equal(latest?.walletProviderId, FREIGHTER_ID);
    assert.ok(readPersistedWalletState() !== null);

    await act(async () => {
      await latest!.disconnect();
    });

    assert.equal(latest?.connected, false);
    assert.equal(latest?.publicKey, undefined);
    assert.equal(latest?.walletName, undefined);
    assert.equal(latest?.walletProviderId, undefined);
    assert.deepEqual(latest?.balances, []);
    assert.equal(readPersistedWalletState(), null);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

test("network-mismatch: Freighter passphrase from another network sets hasMismatch", async () => {
  mockKit();
  freighterAPI.getFreighterNetworkPassphrase = async () =>
    "Public Global Stellar Network ; September 2015";

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    renderProvider(root);
    await flush();

    await act(async () => {
      await latest!.connect();
    });
    await flush();

    assert.equal(latest?.connected, true);
    assert.equal(latest?.networkStatus.hasMismatch, true);
    assert.equal(latest?.networkStatus.walletNetworkLabel, "PUBLIC");
    assert.equal(latest?.networkStatus.appNetworkLabel, "TESTNET");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

test("network-mismatch: matching Freighter passphrase leaves hasMismatch false", async () => {
  mockKit();
  freighterAPI.getFreighterNetworkPassphrase = async () => NETWORK;

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    renderProvider(root);
    await flush();

    await act(async () => {
      await latest!.connect();
    });
    await flush();

    assert.equal(latest?.connected, true);
    assert.equal(latest?.networkStatus.hasMismatch, false);
    assert.equal(latest?.networkStatus.appNetworkLabel, "TESTNET");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});

test("useWalletConfig exposes the provider horizon URL and network", async () => {
  mockKit();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    renderProvider(root);
    assert.equal(latestConfig?.horizonUrl, HORIZON);
    assert.equal(latestConfig?.network, NETWORK);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
