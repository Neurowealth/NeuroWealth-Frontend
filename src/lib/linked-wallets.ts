/**
 * State model for linking several Stellar addresses
 * (docs/rfcs/multi-wallet-portfolio.md). Not wired into WalletProvider yet.
 */
export interface LinkedWallet {
  publicKey: string;
  name: string;
}

export interface LinkedWalletsState {
  wallets: LinkedWallet[];
  activeKey: string | null;
}

export const EMPTY_LINKED_WALLETS: LinkedWalletsState = { wallets: [], activeKey: null };

/** Linking an already linked address updates its name; the first one becomes active. */
export function addWallet(state: LinkedWalletsState, wallet: LinkedWallet): LinkedWalletsState {
  const exists = state.wallets.some((w) => w.publicKey === wallet.publicKey);
  return {
    wallets: exists
      ? state.wallets.map((w) => (w.publicKey === wallet.publicKey ? wallet : w))
      : [...state.wallets, wallet],
    activeKey: state.activeKey ?? wallet.publicKey,
  };
}

export function removeWallet(state: LinkedWalletsState, publicKey: string): LinkedWalletsState {
  const wallets = state.wallets.filter((w) => w.publicKey !== publicKey);
  return {
    wallets,
    activeKey: state.activeKey === publicKey ? (wallets[0]?.publicKey ?? null) : state.activeKey,
  };
}

export function setActiveWallet(state: LinkedWalletsState, publicKey: string): LinkedWalletsState {
  return state.wallets.some((w) => w.publicKey === publicKey)
    ? { ...state, activeKey: publicKey }
    : state;
}

/** Combined view: sum each linked wallet's value; unknown wallets count as zero. */
export function combinedBalance(
  state: LinkedWalletsState,
  balances: Record<string, number>,
): number {
  return state.wallets.reduce((total, w) => total + (balances[w.publicKey] ?? 0), 0);
}
