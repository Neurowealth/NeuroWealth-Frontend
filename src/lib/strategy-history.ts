import { STRATEGIES, type StrategyKind } from "@/lib/strategies";

export const HISTORY_WINDOWS = [30, 90, 365] as const;
export type HistoryWindow = (typeof HISTORY_WINDOWS)[number];

export type StrategyHistoryPoint = { name: string } & Record<StrategyKind, number>;

const DAY_MS = 86_400_000;

/**
 * Illustrative series: the value of 100 invested at the start of the window,
 * with each day's APY oscillating inside the strategy's advertised range.
 * Deterministic. Replace with backend history when an endpoint exists.
 */
export function getStrategyHistory(days: HistoryWindow, end: Date = new Date()): StrategyHistoryPoint[] {
  const values: Record<StrategyKind, number> = { conservative: 100, balanced: 100, growth: 100 };

  return Array.from({ length: days }, (_, index) => {
    const date = new Date(end.getTime() - (days - 1 - index) * DAY_MS);

    if (index > 0) {
      const day = Math.floor(date.getTime() / DAY_MS);
      STRATEGIES.forEach(({ kind, apyMin, apyMax }, offset) => {
        const wave = Math.sin(day / (9 + offset * 4)) * ((apyMax - apyMin) / 2);
        const apy = (apyMin + apyMax) / 2 + wave;
        values[kind] *= 1 + apy / 100 / 365;
      });
    }

    return {
      name: date.toISOString().slice(5, 10),
      conservative: Number(values.conservative.toFixed(3)),
      balanced: Number(values.balanced.toFixed(3)),
      growth: Number(values.growth.toFixed(3)),
    };
  });
}
