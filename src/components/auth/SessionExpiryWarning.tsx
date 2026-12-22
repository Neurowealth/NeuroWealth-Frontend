"use client";

import React from "react";
import { Clock3 } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";

const SESSION_WARNING_LEAD_TIME_MS = 5 * 60 * 1000;

interface SessionExpiryWarningProps {
  expiresAt: number;
  now: number;
  onReauthenticate: () => void;
}

export function SessionExpiryWarning({
  expiresAt,
  now,
  onReauthenticate,
}: SessionExpiryWarningProps) {
  const { messages } = useI18n();
  const remainingMs = expiresAt - now;

  if (remainingMs <= 0 || remainingMs > SESSION_WARNING_LEAD_TIME_MS) {
    return null;
  }

  const minutes = Math.max(1, Math.ceil(remainingMs / 60_000));
  const description = messages.common.sessionExpiryWarning.message.replace(
    "{minutes}",
    String(minutes),
  );

  return (
    <aside
      role="alert"
      className="flex flex-col gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-950 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-center"
    >
      <p className="flex items-center gap-2 text-sm">
        <Clock3 size={16} className="shrink-0" aria-hidden="true" />
        {description}
      </p>
      <button
        type="button"
        onClick={onReauthenticate}
        className="min-h-10 shrink-0 rounded-md border border-amber-700/30 px-3 text-sm font-semibold text-amber-950 hover:bg-amber-500/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-600 dark:text-amber-100"
      >
        {messages.common.sessionExpiryWarning.signIn}
      </button>
    </aside>
  );
}
