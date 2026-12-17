"use client";

import React, { useState, useId } from "react";
import { useI18n } from "@/contexts/I18nContext";
import { formatNumber } from "@/lib/formatters";

export interface PaginationProps {
  totalItems: number;
  itemsPerPage?: number;
  currentPage?: number;
  onPageChange?: (page: number) => void;
  showJump?: boolean;
  className?: string;
}

const ChevronLeft = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const ChevronRight = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

export function getPageNumbers(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, "ellipsis", total];
  if (current >= total - 3) return [1, "ellipsis", total - 4, total - 3, total - 2, total - 1, total];
  return [1, "ellipsis", current - 1, current, current + 1, "ellipsis", total];
}

const BTN_BASE =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border-[0.5px] border-solid bg-transparent px-2 text-[13px] font-[inherit] outline-none transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]";
const BTN_ENABLED =
  "cursor-pointer border-[var(--dt-border)] text-[var(--dt-text-muted)] hover:bg-[var(--dt-hover)] hover:text-[var(--dt-text-strong)]";
const BTN_DISABLED = "cursor-default border-[var(--dt-border)] text-[var(--dt-text-faint)] opacity-50";

export default function Pagination({
  totalItems,
  itemsPerPage = 10,
  currentPage: controlledPage,
  onPageChange,
  showJump = true,
  className = "",
}: PaginationProps) {
  const { messages: { pagination } } = useI18n();
  const jumpId = useId();
  const [internalPage, setInternalPage] = useState(1);
  const [jumpVal, setJumpVal] = useState("");

  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const current = controlledPage ?? internalPage;

  const go = (page: number) => {
    const p = Math.max(1, Math.min(totalPages, page));
    if (!controlledPage) setInternalPage(p);
    onPageChange?.(p);
  };

  const handleJump = (e: React.SyntheticEvent) => {
    e.preventDefault();
    const n = parseInt(jumpVal, 10);
    if (!isNaN(n)) { go(n); setJumpVal(""); }
  };

  const pages = getPageNumbers(current, totalPages);
  const start = (current - 1) * itemsPerPage + 1;
  const end = Math.min(current * itemsPerPage, totalItems);

  return (
    <nav aria-label={pagination.label} className={`flex flex-wrap items-center gap-3 ${className}`}>
      {/* Live region announces page changes to screen readers */}
      <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {pagination.status.replace("{page}", String(current)).replace("{total}", String(totalPages))}
      </span>
      {/* Prev */}
      <button
        onClick={() => go(current - 1)}
        disabled={current === 1}
        aria-label={pagination.previousPage}
        className={`${BTN_BASE} ${current === 1 ? BTN_DISABLED : BTN_ENABLED}`}
      >
        <ChevronLeft />
      </button>

      {/* Page numbers */}
      <div className="flex gap-1">
        {pages.map((p, i) => {
          if (p === "ellipsis") {
            return (
              <span key={`ellipsis-${i}`} className="inline-flex h-9 min-w-7 cursor-default items-center justify-center text-xs tracking-[2px] text-[var(--dt-text-faint)]">
                ···
              </span>
            );
          }
          const isActive = p === current;
          return (
            <button
              key={p}
              onClick={() => go(p)}
              aria-label={pagination.page.replace("{page}", String(p))}
              aria-current={isActive ? "page" : undefined}
              className={`${BTN_BASE} ${isActive ? "cursor-default border-[var(--dt-accent)] bg-[var(--dt-accent)] font-medium text-[var(--dt-on-accent)]" : BTN_ENABLED + " font-normal"}`}
            >
              {p}
            </button>
          );
        })}
      </div>

      {/* Next */}
      <button
        onClick={() => go(current + 1)}
        disabled={current === totalPages}
        aria-label={pagination.nextPage}
        className={`${BTN_BASE} ${current === totalPages ? BTN_DISABLED : BTN_ENABLED}`}
      >
        <ChevronRight />
      </button>

      {/* Jump */}
      {showJump && totalPages > 5 && (
        <form onSubmit={handleJump} className="flex items-center gap-1.5">
          <label htmlFor={jumpId} className="text-xs text-[var(--dt-text-muted)]">{pagination.goTo}</label>
          <input
            id={jumpId}
            type="number"
            min={1}
            max={totalPages}
            value={jumpVal}
            onChange={(e) => setJumpVal(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleJump(e); }}
            className="h-9 w-[52px] rounded-lg border-[0.5px] border-solid border-[var(--dt-border)] bg-transparent px-1.5 text-center text-[13px] font-[inherit] text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
          />
        </form>
      )}

      {/* Count */}
      <span className="ml-auto text-xs text-[var(--dt-text-muted)]">
        {pagination.resultRange
          .replace("{start}", String(start))
          .replace("{end}", String(end))
          .replace("{total}", formatNumber(totalItems))}
      </span>
    </nav>
  );
}