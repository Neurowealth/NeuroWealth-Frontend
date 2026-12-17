import { STORAGE_KEYS } from "@/lib/storage-keys";
import type { StrategyKind } from "@/lib/strategies";

export type RebalanceCadence = "daily" | "weekly" | "monthly";
export const REBALANCE_CADENCES: RebalanceCadence[] = ["daily", "weekly", "monthly"];

export const DEFAULT_CADENCE: Record<StrategyKind, RebalanceCadence> = {
  conservative: "monthly",
  balanced: "weekly",
  growth: "daily",
};

/** The user's override, or null to follow the strategy default. */
export function loadCadenceOverride(): RebalanceCadence | null {
  try {
    const value = localStorage.getItem(STORAGE_KEYS.REBALANCE_CADENCE);
    return REBALANCE_CADENCES.find((cadence) => cadence === value) ?? null;
  } catch {
    return null;
  }
}

export function saveCadenceOverride(cadence: RebalanceCadence | null): void {
  if (cadence) localStorage.setItem(STORAGE_KEYS.REBALANCE_CADENCE, cadence);
  else localStorage.removeItem(STORAGE_KEYS.REBALANCE_CADENCE);
}
