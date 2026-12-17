"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/contexts/I18nContext";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency } from "@/lib/formatters";
import { projectAnnualYield } from "@/lib/projected-yield";
import type { PortfolioPayload } from "@/lib/portfolio";
import type { StrategyCard } from "@/lib/strategies";

const COPY = {
  en: { title: "Estimated yearly yield on", loading: "Loading your balance…", unavailable: "Balance unavailable, so no projection can be shown.", note: "Estimate from each APY range. Not guaranteed." },
  fr: { title: "Rendement annuel estimé sur", loading: "Chargement de votre solde…", unavailable: "Solde indisponible : aucune projection possible.", note: "Estimation à partir de chaque fourchette d'APY. Non garantie." },
};

export function ProjectedImpact({ from, to }: { from: StrategyCard | null; to: StrategyCard }) {
  const { locale } = useI18n();
  const t = COPY[locale];
  const [balance, setBalance] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<PortfolioPayload>("/api/portfolio?scenario=live", {
      signal: controller.signal,
      timeoutMs: 8000,
    })
      .then((data) => setBalance(data?.summary?.totalBalance ?? null))
      .catch(() => {
        if (!controller.signal.aborted) setBalance(null);
      });
    return () => controller.abort();
  }, []);

  if (balance === undefined) return <p className="mb-4 text-xs text-slate-500">{t.loading}</p>;
  if (balance === null) return <p className="mb-4 text-xs text-slate-500">{t.unavailable}</p>;

  return (
    <div className="mb-4 rounded-xl border border-slate-200 p-4 text-sm dark:border-white/8">
      <p className="mb-2 text-slate-500 dark:text-slate-400">
        {t.title} {formatCurrency(balance)}
      </p>
      {[from, to].map((strategy) => {
        if (!strategy) return null;
        const range = projectAnnualYield(balance, strategy.apyMin, strategy.apyMax);
        return (
          <div key={strategy.kind} className="flex justify-between">
            <span className="text-slate-600 dark:text-slate-400">{strategy.title}</span>
            <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
              {formatCurrency(range.min)} – {formatCurrency(range.max)}
            </span>
          </div>
        );
      })}
      <p className="mt-2 text-xs text-slate-500">{t.note}</p>
    </div>
  );
}
