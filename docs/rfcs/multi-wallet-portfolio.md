# RFC: Multi-wallet portfolio aggregation (#1402)

Status: proposed

## Problem

`WalletProvider` holds exactly one connected wallet, so connecting another replaces it. Users with funds across several Stellar addresses have no combined view.

## Proposal

- Keep a list of linked wallets with one marked active (`src/lib/linked-wallets.ts`).
- Only the active wallet signs. `sendPayment`, `publicKey` and `balances` keep their current meaning, so existing consumers do not change.
- Other linked wallets are read-only: balances are loaded from Horizon by address.
- Settings gets a "Linked wallets" section to add, remove and activate wallets.
- `PortfolioDashboard` gets a switcher: a single wallet, or all combined.

## Rollout

1. State model and tests (this change).
2. `WalletProvider` exposes `linkedWallets` and persists addresses only.
3. Settings UI.
4. Dashboard switcher and combined totals.

## Open questions

- Should linking require proof of ownership (a signed message), or is watch-only acceptable?
- Is the backend portfolio keyed by user or by address? Combined yield and APY depend on it.
- How should combined APY be weighted?
- Should linked addresses sync across devices?
