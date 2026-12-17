import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  migrateLegacyWalletStorage,
  readPersistedWalletState,
  persistWalletState,
  clearPersistedWalletState,
  STORAGE_KEYS,
} from './wallet-persistence';

const LEGACY_KEYS = {
  connected: 'wallet_connected',
  provider: 'wallet_provider',
  publicKey: 'wallet_public_key',
  networkPassphrase: 'wallet_network_passphrase',
};

function createLocalStorageStub() {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => (key in store ? store[key] : null)),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = String(value);
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
    key: vi.fn((index: number) => Object.keys(store)[index] ?? null),
    get length() {
      return Object.keys(store).length;
    },
    _dump: () => ({ ...store }),
  };
}

let localStorageStub: ReturnType<typeof createLocalStorageStub>;

beforeEach(() => {
  localStorageStub = createLocalStorageStub();
  vi.stubGlobal('localStorage', localStorageStub);
});

describe('migrateLegacyWalletStorage', () => {
  it('clears legacy keys when new keys are already present', () => {
    localStorageStub.setItem(STORAGE_KEYS.connected, 'true');
    localStorageStub.setItem(STORAGE_KEYS.provider, 'freighter');
    localStorageStub.setItem(STORAGE_KEYS.publicKey, 'GNEWKEY');
    localStorageStub.setItem(LEGACY_KEYS.connected, 'true');
    localStorageStub.setItem(LEGACY_KEYS.provider, 'legacy-provider');
    localStorageStub.setItem(LEGACY_KEYS.publicKey, 'GLEGACYKEY');

    migrateLegacyWalletStorage();

    expect(localStorageStub.getItem(STORAGE_KEYS.connected)).toBe('true');
    expect(localStorageStub.getItem(STORAGE_KEYS.provider)).toBe('freighter');
    expect(localStorageStub.getItem(STORAGE_KEYS.publicKey)).toBe('GNEWKEY');
    expect(localStorageStub.getItem(LEGACY_KEYS.connected)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.provider)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.publicKey)).toBeNull();
  });

  it('clears and returns when there is no legacy data', () => {
    migrateLegacyWalletStorage();

    expect(localStorageStub.getItem(STORAGE_KEYS.connected)).toBeNull();
    expect(localStorageStub.getItem(STORAGE_KEYS.provider)).toBeNull();
    expect(localStorageStub.getItem(STORAGE_KEYS.publicKey)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.connected)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.provider)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.publicKey)).toBeNull();
  });

  it('discards partial legacy data and clears legacy keys', () => {
    localStorageStub.setItem(LEGACY_KEYS.connected, 'true');

    migrateLegacyWalletStorage();

    expect(localStorageStub.getItem(STORAGE_KEYS.connected)).toBeNull();
    expect(localStorageStub.getItem(STORAGE_KEYS.provider)).toBeNull();
    expect(localStorageStub.getItem(STORAGE_KEYS.publicKey)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.connected)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.provider)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.publicKey)).toBeNull();
  });

  it('migrates full legacy data to new keys then clears legacy keys', () => {
    localStorageStub.setItem(LEGACY_KEYS.connected, 'true');
    localStorageStub.setItem(LEGACY_KEYS.provider, 'freighter');
    localStorageStub.setItem(LEGACY_KEYS.publicKey, 'GLEGACYKEY');
    localStorageStub.setItem(LEGACY_KEYS.networkPassphrase, 'Test SDF Network ; September 2015');

    migrateLegacyWalletStorage();

    expect(localStorageStub.getItem(STORAGE_KEYS.connected)).toBe('true');
    expect(localStorageStub.getItem(STORAGE_KEYS.provider)).toBe('freighter');
    expect(localStorageStub.getItem(STORAGE_KEYS.publicKey)).toBe('GLEGACYKEY');
    expect(localStorageStub.getItem(STORAGE_KEYS.networkPassphrase)).toBe(
      'Test SDF Network ; September 2015'
    );
    expect(localStorageStub.getItem(LEGACY_KEYS.connected)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.provider)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.publicKey)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.networkPassphrase)).toBeNull();
  });
});

describe('readPersistedWalletState', () => {
  it('returns parsed state when complete', () => {
    localStorageStub.setItem(STORAGE_KEYS.connected, 'true');
    localStorageStub.setItem(STORAGE_KEYS.provider, 'freighter');
    localStorageStub.setItem(STORAGE_KEYS.publicKey, 'GABC123');
    localStorageStub.setItem(STORAGE_KEYS.networkPassphrase, 'Test SDF Network ; September 2015');

    const state = readPersistedWalletState();

    expect(state).toEqual({
      connected: true,
      provider: 'freighter',
      publicKey: 'GABC123',
      networkPassphrase: 'Test SDF Network ; September 2015',
    });
  });

  it('returns null when state is incomplete', () => {
    localStorageStub.setItem(STORAGE_KEYS.connected, 'true');
    localStorageStub.setItem(STORAGE_KEYS.provider, 'freighter');

    expect(readPersistedWalletState()).toBeNull();
  });

  it('returns null when nothing is stored', () => {
    expect(readPersistedWalletState()).toBeNull();
  });
});

describe('persistWalletState', () => {
  it('writes expected keys including optional networkPassphrase', () => {
    persistWalletState({
      connected: true,
      provider: 'freighter',
      publicKey: 'GABC123',
      networkPassphrase: 'Test SDF Network ; September 2015',
    });

    expect(localStorageStub.getItem(STORAGE_KEYS.connected)).toBe('true');
    expect(localStorageStub.getItem(STORAGE_KEYS.provider)).toBe('freighter');
    expect(localStorageStub.getItem(STORAGE_KEYS.publicKey)).toBe('GABC123');
    expect(localStorageStub.getItem(STORAGE_KEYS.networkPassphrase)).toBe(
      'Test SDF Network ; September 2015'
    );
  });

  it('writes expected keys without networkPassphrase', () => {
    persistWalletState({
      connected: true,
      provider: 'freighter',
      publicKey: 'GABC123',
    });

    expect(localStorageStub.getItem(STORAGE_KEYS.connected)).toBe('true');
    expect(localStorageStub.getItem(STORAGE_KEYS.provider)).toBe('freighter');
    expect(localStorageStub.getItem(STORAGE_KEYS.publicKey)).toBe('GABC123');
    expect(localStorageStub.getItem(STORAGE_KEYS.networkPassphrase)).toBeNull();
  });
});

describe('clearPersistedWalletState', () => {
  it('removes both new and legacy keys', () => {
    localStorageStub.setItem(STORAGE_KEYS.connected, 'true');
    localStorageStub.setItem(STORAGE_KEYS.provider, 'freighter');
    localStorageStub.setItem(STORAGE_KEYS.publicKey, 'GABC123');
    localStorageStub.setItem(STORAGE_KEYS.networkPassphrase, 'Test SDF Network ; September 2015');
    localStorageStub.setItem(LEGACY_KEYS.connected, 'true');
    localStorageStub.setItem(LEGACY_KEYS.provider, 'freighter');
    localStorageStub.setItem(LEGACY_KEYS.publicKey, 'GABC123');
    localStorageStub.setItem(LEGACY_KEYS.networkPassphrase, 'Test SDF Network ; September 2015');

    clearPersistedWalletState();

    expect(localStorageStub.getItem(STORAGE_KEYS.connected)).toBeNull();
    expect(localStorageStub.getItem(STORAGE_KEYS.provider)).toBeNull();
    expect(localStorageStub.getItem(STORAGE_KEYS.publicKey)).toBeNull();
    expect(localStorageStub.getItem(STORAGE_KEYS.networkPassphrase)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.connected)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.provider)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.publicKey)).toBeNull();
    expect(localStorageStub.getItem(LEGACY_KEYS.networkPassphrase)).toBeNull();
  });
});