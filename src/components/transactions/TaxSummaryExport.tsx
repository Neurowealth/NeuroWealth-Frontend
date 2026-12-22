"use client";

import { useState } from "react";
import { useI18n } from "@/contexts/I18nContext";
import { apiRequest } from "@/lib/api-client";
import { buildTaxSummary, taxSummaryToCsv } from "@/lib/tax-summary";
import type { TransactionHistoryItem, TransactionHistoryPage } from "@/lib/transaction-history";

const COPY = {
  en: { year: "Tax year", button: "Export tax summary (CSV)", busy: "Preparing…", empty: "No completed transactions in that year.", failed: "The export failed. Please try again." },
  fr: { year: "Année fiscale", button: "Exporter le résumé fiscal (CSV)", busy: "Préparation…", empty: "Aucune transaction terminée cette année-là.", failed: "L'exportation a échoué. Veuillez réessayer." },
};

async function fetchYear(year: number): Promise<TransactionHistoryItem[]> {
  const items: TransactionHistoryItem[] = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
    const result = await apiRequest<TransactionHistoryPage>(
      `/api/transaction-history?dateFrom=${year}-01-01&dateTo=${year}-12-31&page=${page}&pageSize=50`,
      { timeoutMs: 12000 },
    );
    items.push(...result.items);
    totalPages = result.totalPages;
  }
  return items;
}

export function TaxSummaryExport() {
  const { locale } = useI18n();
  const t = COPY[locale];
  const currentYear = new Date().getUTCFullYear();
  const [year, setYear] = useState(currentYear - 1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const exportCsv = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const summary = buildTaxSummary(await fetchYear(year), year);
      if (summary.rows.length === 0) {
        setMessage(t.empty);
        return;
      }
      const url = URL.createObjectURL(new Blob([taxSummaryToCsv(summary)], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `neurowealth-tax-summary-${year}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      setMessage(t.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
      <label className="flex items-center gap-2">
        {t.year}
        <select
          value={year}
          disabled={busy}
          onChange={(event) => setYear(Number(event.target.value))}
          className="rounded border border-slate-300 bg-transparent px-2 py-1 disabled:opacity-50"
        >
          {Array.from({ length: 6 }, (_, i) => currentYear - i).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={exportCsv} disabled={busy} className="underline disabled:opacity-50">
        {busy ? t.busy : t.button}
      </button>
      {message && <span role="status">{message}</span>}
    </div>
  );
}
