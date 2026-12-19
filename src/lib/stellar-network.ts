import { Networks } from "@stellar/stellar-sdk";

export type ConfiguredStellarNetwork = "testnet" | "mainnet";

/**
 * Resolves NEXT_PUBLIC_STELLAR_NETWORK to a normalized app network id.
 */
export function getConfiguredStellarNetwork(): ConfiguredStellarNetwork {
  const raw = (process.env.NEXT_PUBLIC_STELLAR_NETWORK || "testnet").toLowerCase();
  return raw === "mainnet" || raw === "public" ? "mainnet" : "testnet";
}

export function getConfiguredNetworkPassphrase(): string {
  return getConfiguredStellarNetwork() === "mainnet"
    ? Networks.PUBLIC
    : Networks.TESTNET;
}

export function formatConfiguredNetworkLabel(): string {
  return getConfiguredStellarNetwork() === "mainnet" ? "PUBLIC" : "TESTNET";
}

const STELLAR_EXPERT_NETWORK_PATH: Record<ConfiguredStellarNetwork, string> = {
  testnet: "testnet",
  mainnet: "public",
};

/**
 * Builds a Stellar Expert transaction URL for the configured app network.
 * Mainnet maps to Stellar Expert's `public` explorer path.
 */
export function getStellarExpertTxUrl(txHash: string): string {
  const networkPath = STELLAR_EXPERT_NETWORK_PATH[getConfiguredStellarNetwork()];
  return `https://stellar.expert/explorer/${networkPath}/tx/${txHash}`;
}

export function networkPassphrasesMatch(
  expected: string,
  actual?: string | null,
): boolean {
  if (!actual) return true;
  return expected === actual;
}
