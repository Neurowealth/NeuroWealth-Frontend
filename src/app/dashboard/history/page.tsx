"use client";

import { TransactionHistory } from "@/components/transactions/TransactionHistory";
import { useState, useEffect, useRef } from "react";
import { Clock, AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";
import { EmptyState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { useSandbox } from "@/contexts/SandboxContext";
import { SandboxBadge } from "@/components/ui/SandboxBadge";
import { DataBoundary } from "@/components/ui/DataBoundary";
import { TaxSummaryExport } from "@/components/transactions/TaxSummaryExport";

export default function HistoryPage() {
  const { getCurrentScenario, isSandboxMode } = useSandbox();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const retryTimer = useRef<ReturnType<typeof setTimeout>>();
  const scenario = getCurrentScenario("history");

  const handleRetry = () => {
    clearTimeout(retryTimer.current);
    setError(null);
    setLoading(true);
    retryTimer.current = setTimeout(() => setLoading(false), 1000);
  };

  useEffect(() => () => clearTimeout(retryTimer.current), []);

  useEffect(() => {
    if (scenario === "loading") {
      setLoading(true);
      const timer = setTimeout(() => setLoading(false), 3000);
      return () => clearTimeout(timer);
    } else if (scenario === "timeout") {
      setLoading(true);
      const timer = setTimeout(() => {
        setLoading(false);
        setError(new Error("Request timed out. Please try again."));
      }, 5000);
      return () => clearTimeout(timer);
    } else {
      setLoading(false);
      setError(null);
    }
  }, [scenario]);

  return (
    <div className={`px-6 pt-8${scenario === "empty" ? " min-h-[60vh] flex flex-col" : ""}`}>
      <div className="flex items-center justify-between pb-4">
        <h1 className="text-2xl font-bold text-slate-100">History</h1>
        {isSandboxMode && <SandboxBadge scenario={scenario} />}
      </div>

      <TaxSummaryExport />

      <DataBoundary
        loading={loading}
        error={error}
        onRetry={handleRetry}
        skeleton={<TableSkeleton rows={6} cols={5} />}
        label="transaction history"
      >
        {scenario === "empty" ? (
          <div className="flex-1 flex items-center justify-center">
            <EmptyState
              icon={<Clock size={32} />}
              heading="No transaction history"
              body="Once you make your first deposit or withdrawal, your transaction history will appear here."
              ctaLabel="Make a deposit"
              ctaHref="/dashboard/transactions?kind=deposit"
            />
          </div>
        ) : (
          <div className="space-y-4">
            {scenario === "partial-failure" && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/30 bg-amber-500/8 px-4 py-3 flex items-start gap-3"
              >
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm text-amber-300">
                  Some transaction data could not be loaded. Showing partial results.
                </p>
              </div>
            )}
            {/*
              The full deposits / withdrawals / rebalancing timeline with filters,
              pagination, status tags, and tx-hash explorer links (Issue 472).
            */}
            <TransactionHistory embedded />
          </div>
        )}
      </DataBoundary>
    </div>
  );
}
