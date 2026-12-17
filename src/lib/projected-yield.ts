export interface YieldRange {
  min: number;
  max: number;
}

/** Simple annualised yield on a balance for an APY range given in percent. */
export function projectAnnualYield(balance: number, apyMin: number, apyMax: number): YieldRange {
  const safe = Number.isFinite(balance) && balance > 0 ? balance : 0;
  return { min: (safe * apyMin) / 100, max: (safe * apyMax) / 100 };
}
