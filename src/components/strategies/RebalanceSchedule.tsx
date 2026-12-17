"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/contexts/I18nContext";
import {
  DEFAULT_CADENCE,
  loadCadenceOverride,
  REBALANCE_CADENCES,
  saveCadenceOverride,
  type RebalanceCadence,
} from "@/lib/rebalance-schedule";
import type { StrategyKind } from "@/lib/strategies";

const COPY = {
  en: { title: "Rebalance schedule", custom: "Use a custom cadence", cadence: "Cadence", fallback: "Strategy default", daily: "Daily", weekly: "Weekly", monthly: "Monthly", note: "Preview: saved on this device only. Rebalancing still follows the strategy default." },
  fr: { title: "Calendrier de rééquilibrage", custom: "Utiliser une fréquence personnalisée", cadence: "Fréquence", fallback: "Par défaut", daily: "Quotidien", weekly: "Hebdomadaire", monthly: "Mensuel", note: "Aperçu : enregistré uniquement sur cet appareil. Le rééquilibrage suit toujours la valeur par défaut." },
};

export function RebalanceSchedule({ strategy }: { strategy: StrategyKind }) {
  const { locale } = useI18n();
  const t = COPY[locale];
  const [override, setOverride] = useState<RebalanceCadence | null>(null);

  useEffect(() => setOverride(loadCadenceOverride()), []);

  const update = (cadence: RebalanceCadence | null) => {
    saveCadenceOverride(cadence);
    setOverride(cadence);
  };

  return (
    <section
      aria-label={t.title}
      className="space-y-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-white/8"
    >
      <h2 className="text-base font-semibold text-slate-800 dark:text-slate-200">{t.title}</h2>
      <p className="text-slate-600 dark:text-slate-400">
        {t.fallback}: {t[DEFAULT_CADENCE[strategy]]}
      </p>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={override !== null}
          onChange={(event) => update(event.target.checked ? DEFAULT_CADENCE[strategy] : null)}
        />
        {t.custom}
      </label>
      {override && (
        <label className="flex items-center gap-2">
          {t.cadence}
          <select
            value={override}
            onChange={(event) => update(event.target.value as RebalanceCadence)}
            className="rounded border border-slate-300 bg-transparent px-2 py-1"
          >
            {REBALANCE_CADENCES.map((cadence) => (
              <option key={cadence} value={cadence}>
                {t[cadence]}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="text-xs text-slate-500">{t.note}</p>
    </section>
  );
}
