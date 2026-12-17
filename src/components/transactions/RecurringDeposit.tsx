"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/contexts/I18nContext";
import { formatCurrency, formatTimestamp } from "@/lib/formatters";
import {
  addRecurringDeposit,
  loadRecurringDeposits,
  removeRecurringDeposit,
  type Cadence,
  type RecurringDeposit as Schedule,
} from "@/lib/recurring-deposits";

const COPY = {
  en: { toggle: "Make this recurring", cadence: "Cadence", weekly: "Weekly", monthly: "Monthly", note: "The schedule is saved on this device once the deposit succeeds. Deposits are not yet executed automatically.", list: "Recurring deposits", next: "Next", cancel: "Cancel" },
  fr: { toggle: "Rendre ce dépôt récurrent", cadence: "Fréquence", weekly: "Hebdomadaire", monthly: "Mensuel", note: "Le programme est enregistré sur cet appareil après un dépôt réussi. Les dépôts ne sont pas encore exécutés automatiquement.", list: "Dépôts récurrents", next: "Prochain", cancel: "Annuler" },
};

interface RecurringDepositProps {
  /** Show the toggle (deposit form step). The component stays mounted otherwise. */
  showToggle: boolean;
  /** Set once a deposit has succeeded. */
  completed: { reference: string; amount: number } | null;
}

export function RecurringDeposit({ showToggle, completed }: RecurringDepositProps) {
  const { locale } = useI18n();
  const t = COPY[locale];
  const [enabled, setEnabled] = useState(false);
  const [cadence, setCadence] = useState<Cadence>("monthly");
  const [schedules, setSchedules] = useState<Schedule[]>([]);

  useEffect(() => setSchedules(loadRecurringDeposits()), []);

  const reference = completed?.reference;
  const amount = completed?.amount;
  useEffect(() => {
    if (!enabled || !reference || !amount) return;
    setSchedules(addRecurringDeposit(reference, amount, cadence));
    setEnabled(false);
  }, [enabled, reference, amount, cadence]);

  return (
    <div className="mt-4 space-y-3 text-sm">
      {showToggle && (
        <fieldset className="space-y-2">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
            {t.toggle}
          </label>
          {enabled && (
            <>
              <label className="flex items-center gap-2">
                {t.cadence}
                <select
                  value={cadence}
                  onChange={(event) => setCadence(event.target.value as Cadence)}
                  className="rounded border border-slate-300 bg-transparent px-2 py-1"
                >
                  <option value="weekly">{t.weekly}</option>
                  <option value="monthly">{t.monthly}</option>
                </select>
              </label>
              <p className="text-xs text-slate-500">{t.note}</p>
            </>
          )}
        </fieldset>
      )}
      {schedules.length > 0 && (
        <section aria-label={t.list}>
          <h3 className="mb-1 font-semibold">{t.list}</h3>
          <ul className="space-y-1">
            {schedules.map((schedule) => (
              <li key={schedule.id} className="flex items-center justify-between gap-2">
                <span>
                  {formatCurrency(schedule.amount)} · {t[schedule.cadence]} · {t.next}{" "}
                  {formatTimestamp(schedule.nextRunAt)}
                </span>
                <button
                  type="button"
                  className="text-xs text-red-500"
                  onClick={() => setSchedules(removeRecurringDeposit(schedule.id))}
                >
                  {t.cancel}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
