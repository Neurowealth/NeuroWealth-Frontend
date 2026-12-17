"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, type ComponentProps } from "react";
import { useI18n } from "@/contexts/I18nContext";
import type { LineChartWrapper } from "@/components/charts/LineChartWrapper";
import { getStrategyHistory, HISTORY_WINDOWS, type HistoryWindow } from "@/lib/strategy-history";
import type { StrategyCard } from "@/lib/strategies";

// Loaded lazily so recharts stays out of the initial bundle.
const LineChart = dynamic<ComponentProps<typeof LineChartWrapper>>(
  () => import("@/components/charts/LineChartWrapper").then((mod) => mod.LineChartWrapper),
  { ssr: false },
);

const COPY = {
  en: { title: "Historical performance", note: "Illustrative sample data: value of 100 invested at the start of the window. Not actual returns.", days: "days" },
  fr: { title: "Performance historique", note: "Données d'exemple : valeur de 100 investis au début de la période. Pas des rendements réels.", days: "jours" },
};

const LINES = {
  conservative: { color: "#0ea5e9", strokeDasharray: "0" },
  balanced: { color: "#f59e0b", strokeDasharray: "6 3" },
  growth: { color: "#ef4444", strokeDasharray: "2 2" },
};

export function StrategyPerformanceChart({ strategies }: { strategies: StrategyCard[] }) {
  const { locale } = useI18n();
  const t = COPY[locale];
  const [days, setDays] = useState<HistoryWindow>(90);
  const data = useMemo(() => getStrategyHistory(days), [days]);

  return (
    <section aria-label={t.title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-800 dark:text-slate-200">{t.title}</h2>
        <div role="group" aria-label={t.title} className="flex gap-1.5">
          {HISTORY_WINDOWS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={days === option}
              onClick={() => setDays(option)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                days === option
                  ? "border-sky-500 bg-sky-500 text-white"
                  : "border-slate-200 text-slate-600 dark:border-white/15 dark:text-slate-400"
              }`}
            >
              {option} {t.days}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 p-4 dark:border-white/8">
        <LineChart
          data={data.map((point) => ({ ...point, value: point.balanced }))}
          showLegend
          aria-label={t.title}
          series={strategies.map((s) => ({ dataKey: s.kind, name: s.title, ...LINES[s.kind] }))}
        />
      </div>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{t.note}</p>
    </section>
  );
}
