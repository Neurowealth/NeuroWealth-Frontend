/**
 * useTransactionFlow.ts
 *
 * Orchestrates the deposit/withdrawal state machine that TransactionFlow.tsx
 * previously ran inline: theme/kind/preview <-> route sync, sandbox-scenario
 * simulation, and the quote -> confirm -> submit -> pending -> receipt
 * transitions (including error-recovery retries). Composes
 * useTransactionForm and useTransactionAPI, which already own form state and
 * the raw quote/submit API calls respectively — this hook owns the stage
 * machine that ties them together.
 *
 * Router/search-params/sandbox state are passed in rather than read from
 * next/navigation or SandboxContext directly, so the hook can be unit-tested
 * with plain objects instead of a Next.js router or React context provider.
 */

import { startTransition, useEffect, useRef, useState } from "react";
import {
  buildPreviewSnapshot,
  buildTransactionReceipt,
  getAssetKey,
  getTransactionContext,
  getWithdrawableMax,
  parsePreviewState,
  parseTransactionKind,
  PendingTransaction,
  resolveWalletAssetBalances,
  TransactionKind,
  TransactionPreviewState,
  TransactionQuote,
  TransactionReceipt,
  type RecoveryAction,
  type TransactionDomainMessages,
  type WalletAssetOption,
} from "@/lib/transactions";
import {
  DEFAULT_STRATEGY_LABEL,
  loadStoredStrategyLabel,
  resolveStrategyLabel,
} from "@/lib/strategies";
import type { ScenarioType } from "@/contexts/SandboxContext";
import { useWallet, type WalletContextState } from "@/contexts";
import { getTheme } from "../utils/transaction-utils";
import { useTransactionForm } from "./useTransactionForm";
import { useTransactionAPI } from "./useTransactionAPI";
import { getAuditService } from "@/lib/audit-service";

type ThemeMode = "light" | "dark";
type Stage = "form" | "confirm" | "pending" | "success" | "failure" | "error";

export interface RouteSearchParams {
  get(key: string): string | null;
  toString(): string;
}

export interface FlowRouter {
  replace(href: string, options?: { scroll?: boolean }): void;
}

export interface UseTransactionFlowArgs {
  searchParams: RouteSearchParams;
  router: FlowRouter;
  isSandboxMode: boolean;
  scenario: ScenarioType;
  tDomain: TransactionDomainMessages;
  strategyLabel?: string;
  walletOverride?: Partial<WalletContextState>;
}

export function useTransactionFlow({
  searchParams,
  router,
  isSandboxMode,
  scenario,
  tDomain,
  strategyLabel,
  walletOverride,
}: UseTransactionFlowArgs) {
  const walletContext = useWallet();
  const wallet: WalletContextState = walletOverride
    ? { ...walletContext, ...walletOverride }
    : walletContext;
  const timeoutRef = useRef<number | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => getTheme(searchParams));
  const [kind, setKind] = useState<TransactionKind>(() =>
    parseTransactionKind(searchParams.get("kind")),
  );
  const [preview, setPreview] = useState<TransactionPreviewState>(() =>
    parsePreviewState(searchParams.get("preview")),
  );
  const [stage, setStage] = useState<Stage>("form");
  const [quote, setQuote] = useState<TransactionQuote | null>(null);
  const [pending, setPending] = useState<PendingTransaction | null>(null);
  const [receipt, setReceipt] = useState<TransactionReceipt | null>(null);
  const [requestMessage, setRequestMessage] = useState<string | null>(null);
  const [lastFailedAction, setLastFailedAction] = useState<
    "review" | "confirm" | null
  >(null);
  const [storedStrategyLabel, setStoredStrategyLabel] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (strategyLabel?.trim()) {
      return;
    }

    const stored = loadStoredStrategyLabel();
    if (stored) {
      setStoredStrategyLabel(stored);
    }
  }, [strategyLabel]);

  const selectedStrategyLabel = strategyLabel?.trim()
    ? resolveStrategyLabel(strategyLabel)
    : storedStrategyLabel ?? undefined;
  const selectedStrategyLabelRef = useRef(selectedStrategyLabel);
  selectedStrategyLabelRef.current = selectedStrategyLabel;

  const baseContext = getTransactionContext(
    kind,
    tDomain.context,
    selectedStrategyLabel,
  );

  const assetOptions: WalletAssetOption[] =
    wallet.connected && wallet.balances.length > 0
      ? resolveWalletAssetBalances(wallet.balances, baseContext.availableAmount)
      : [{ key: "XLM", code: "XLM", balance: baseContext.availableAmount }];

  const trustlineCount = wallet.balances.filter(
    (entry) => entry.asset_type !== "native",
  ).length;

  const [selectedAssetKeyOverride, setSelectedAssetKeyOverride] = useState<string | null>(null);

  const {
    formValues,
    fieldErrors,
    updateField,
    validate,
    reset: resetForm,
    setErrors,
    setValues,
  } = useTransactionForm(kind, tDomain, {
    availableAmount:
      (
        assetOptions.find((opt) => opt.key === (selectedAssetKeyOverride ?? "XLM")) ??
        assetOptions[0]
      )?.balance ?? baseContext.availableAmount,
    reserveInfo: { trustlineCount },
  });

  const activeAssetKey = getAssetKey(formValues.asset);
  if (activeAssetKey !== selectedAssetKeyOverride) {
    // Keep override in sync during render for next validation/max calculation.
  }

  const selectedAssetOption =
    assetOptions.find((opt) => opt.key === activeAssetKey) ?? assetOptions[0];
  const effectiveAvailableAmount =
    selectedAssetOption?.balance ?? baseContext.availableAmount;

  const context = {
    ...baseContext,
    availableAmount: effectiveAvailableAmount,
  };

  const {
    isSubmitting,
    recovery,
    lastErrorReference,
    requestQuote,
    submitTransaction,
    clearRecovery,
    setSubmitting,
    cancelRequest,
    reset: resetApi,
  } = useTransactionAPI();

  useEffect(() => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    cancelRequest();

    if (preview === "interactive") {
      setStage("form");
      resetForm();
      setQuote(null);
      setPending(null);
      setReceipt(null);
      setRequestMessage(null);
      resetApi();
      setLastFailedAction(null);
      return;
    }

    const snapshot = buildPreviewSnapshot(
      kind,
      preview,
      tDomain,
      selectedStrategyLabelRef.current,
    );

    setStage(snapshot.stage);
    setValues(snapshot.form);
    setErrors(snapshot.fieldErrors);
    setQuote(snapshot.quote);
    setPending(snapshot.pending);
    setReceipt(snapshot.receipt);
    setRequestMessage(null);
    resetApi();
    setLastFailedAction(null);
  }, [kind, preview, cancelRequest, resetForm, resetApi, setValues, setErrors, tDomain]);

  useEffect(() => {
    if (preview === "interactive") {
      return;
    }

    const snapshot = buildPreviewSnapshot(
      kind,
      preview,
      tDomain,
      selectedStrategyLabel,
    );
    setQuote(snapshot.quote);
    setPending(snapshot.pending);
    setReceipt(snapshot.receipt);
  }, [kind, preview, tDomain, selectedStrategyLabel]);

  // Handle sandbox scenarios
  useEffect(() => {
    if (isSandboxMode && scenario !== "success") {
      if (scenario === "loading") {
        setSubmitting(true);
        setRequestMessage("Loading transaction data...");
        const timer = setTimeout(() => {
          setSubmitting(false);
          setRequestMessage(null);
        }, 3000);
        return () => clearTimeout(timer);
      } else if (scenario === "timeout") {
        setSubmitting(true);
        setRequestMessage("Request timed out. Please try again.");
        const timer = setTimeout(() => {
          setSubmitting(false);
          setRequestMessage(
            "Connection timeout. Please check your network and retry.",
          );
        }, 5000);
        return () => clearTimeout(timer);
      } else if (scenario === "partial-failure") {
        setRequestMessage(
          "Partial service degradation. Some features may be unavailable.",
        );
        setStage("form");
      } else if (scenario === "empty") {
        setStage("form");
        resetForm();
        setQuote(null);
        setPending(null);
        setReceipt(null);
        setRequestMessage("No transaction data available.");
      }
    }
  }, [scenario, isSandboxMode, kind, setSubmitting, resetForm]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      // Abort any in-flight request on unmount to prevent state updates on an
      // unmounted component and to avoid leaking the pending completion timer.
      cancelRequest();
    };
  }, [cancelRequest]);

  function syncRoute(
    nextTheme: ThemeMode,
    nextKind: TransactionKind,
    nextPreview: TransactionPreviewState,
  ) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("theme", nextTheme);
    params.set("kind", nextKind);

    if (nextPreview === "interactive") {
      params.delete("preview");
    } else {
      params.set("preview", nextPreview);
    }

    startTransition(() => {
      router.replace(`/dashboard/transactions?${params.toString()}`, {
        scroll: false,
      });
    });
  }

  function handleThemeChange(nextTheme: ThemeMode) {
    setTheme(nextTheme);
    syncRoute(nextTheme, kind, preview);
  }

  function handleKindChange(nextKind: TransactionKind) {
    setKind(nextKind);
    syncRoute(theme, nextKind, preview);
  }

  function handlePreviewChange(nextPreview: TransactionPreviewState) {
    setPreview(nextPreview);
    syncRoute(theme, kind, nextPreview);
  }

  function handleMaxAmount() {
    const isNativeXlm = selectedAssetOption?.key === "XLM";
    const maxAmount =
      kind === "withdrawal" && isNativeXlm && wallet.connected
        ? getWithdrawableMax(effectiveAvailableAmount, { trustlineCount })
        : effectiveAvailableAmount;
    updateField("amount", maxAmount.toFixed(2));
  }

  async function handleAddTrustline(asset: { code: string; issuer: string }) {
    if (!wallet.addTrustline) {
      throw new Error("Wallet does not support adding trustlines.");
    }
    const normalizedCode = asset.code.trim().toUpperCase();
    const normalizedIssuer = asset.issuer.trim();
    await wallet.addTrustline({ code: normalizedCode, issuer: normalizedIssuer });
    const nextAsset = { code: normalizedCode, issuer: normalizedIssuer };
    setSelectedAssetKeyOverride(getAssetKey(nextAsset));
    updateField("asset", nextAsset);
  }

  async function submitReview() {
    if (preview !== "interactive") {
      return;
    }

    if (!validate()) {
      return;
    }

    setRequestMessage(null);
    clearRecovery();
    setLastFailedAction(null);

    const result = await requestQuote(
      kind,
      formValues,
      quote?.reference,
      selectedStrategyLabel,
    );

    if (result.status === "aborted") {
      return;
    }

    if (result.status === "success") {
      setErrors({});
      setQuote(result.quote);
      const serverStrategy = result.quote.strategyLabel.trim();
      if (!strategyLabel?.trim() && !storedStrategyLabel && serverStrategy) {
        const resolvedServerStrategy = resolveStrategyLabel(serverStrategy);
        if (resolvedServerStrategy !== DEFAULT_STRATEGY_LABEL) {
          setStoredStrategyLabel(resolvedServerStrategy);
        }
      }
      setStage("confirm");
      setLastFailedAction(null);
      return;
    }

    setLastFailedAction("review");
    setErrors(result.fieldErrors);
    setStage("error");
  }

  async function handleReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitReview();
  }

  async function handleConfirm() {
    if (preview !== "interactive") {
      return;
    }

    setRequestMessage(null);
    clearRecovery();
    setLastFailedAction(null);

    if (kind === "deposit" && wallet.connected && wallet.sendPayment) {
      try {
        await wallet.sendPayment({
          to: formValues.walletAddress.trim(),
          amount: formValues.amount.trim(),
          asset: selectedAssetOption?.issuer
            ? { code: selectedAssetOption.code, issuer: selectedAssetOption.issuer }
            : "XLM",
          memo: quote?.reference,
        });
      } catch (error) {
        setLastFailedAction("confirm");
        setRequestMessage(
          error instanceof Error
            ? error.message
            : "Wallet payment failed or was rejected.",
        );
        return;
      }
    }

    const result = await submitTransaction(
      kind,
      formValues,
      quote?.reference,
      selectedStrategyLabel,
    );

    if (result.status === "aborted") {
      return;
    }

    if (result.status === "success") {
      setPending(result.pending);
      setQuote(result.pending.quote);
      const serverStrategy = result.pending.quote.strategyLabel.trim();
      if (!strategyLabel?.trim() && !storedStrategyLabel && serverStrategy) {
        const resolvedServerStrategy = resolveStrategyLabel(serverStrategy);
        if (resolvedServerStrategy !== DEFAULT_STRATEGY_LABEL) {
          setStoredStrategyLabel(resolvedServerStrategy);
        }
      }
      setStage("pending");
      setLastFailedAction(null);
      void getAuditService().logEvent("transaction", {
        kind,
        status: "pending",
        reference: result.pending.quote.reference,
      });

      timeoutRef.current = window.setTimeout(() => {
        const nextReceipt = buildTransactionReceipt(
          result.pending,
          result.pending.nextStatus === "failure" ? "failure" : "success",
          tDomain.receipt
        );

        setReceipt(nextReceipt);
        setStage(nextReceipt.status);
        setSubmitting(false);
      }, result.pending.completionDelayMs);
      return;
    }

    setLastFailedAction("confirm");
    setErrors(result.fieldErrors);
    setStage("error");
  }

  function resetFlow() {
    handlePreviewChange("interactive");
  }

  /**
   * Handles recovery actions from the error recovery UI.
   * Maps user choices to product actions: retry (submitAgain), edit (backToForm), or support (open email).
   */
  function handleRecoveryAction(action: RecoveryAction) {
    switch (action) {
      case "retry": {
        // Clear error state and retry the failed operation with the saved values.
        clearRecovery();
        setRequestMessage("Retrying request...");
        if (lastFailedAction === "confirm" && quote) {
          void handleConfirm();
        } else {
          void submitReview();
        }
        break;
      }
      case "edit": {
        // Return to form so user can review and edit amount or wallet details
        setStage("form");
        clearRecovery();
        setSubmitting(false);
        setLastFailedAction(null);
        break;
      }
      case "support": {
        // Open email client to contact support with transaction reference
        const email = recovery?.supportEmail || "support@neurowealth.com";
        const subject = encodeURIComponent(
          `Transaction issue - Reference: ${lastErrorReference || "unknown"}`,
        );
        const body = encodeURIComponent(
          `Describe your issue here.\n\nTransaction Reference: ${lastErrorReference || "N/A"}\nTransaction Type: ${kind}\n`,
        );
        window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
        break;
      }
    }
  }

  return {
    theme,
    kind,
    preview,
    stage,
    quote,
    pending,
    receipt,
    requestMessage,
    context,
    assetOptions,
    selectedAssetOption,
    canAddTrustline: Boolean(wallet.connected && wallet.addTrustline),
    formValues,
    fieldErrors,
    isSubmitting,
    recovery,
    updateField: ((field: keyof typeof formValues, value: (typeof formValues)[keyof typeof formValues]) => {
      if (field === "asset") {
        setSelectedAssetKeyOverride(getAssetKey(value as typeof formValues.asset));
      }
      updateField(field, value);
    }) as typeof updateField,
    handleThemeChange,
    handleKindChange,
    handlePreviewChange,
    handleMaxAmount,
    handleAddTrustline,
    submitReview,
    handleReview,
    handleConfirm,
    handleRecoveryAction,
    resetFlow,
    setStage,
  };
}
