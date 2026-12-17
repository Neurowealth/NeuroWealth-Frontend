"use client";

import React from "react";
import { useI18n } from "@/contexts/I18nContext";

export interface FilterOption {
  id: string;
  label: string;
  count?: number;
  group?: string;
}

export interface FilterChipsProps {
  options: FilterOption[];
  selected: string[];
  onChange: (selected: string[]) => void;
  className?: string;
}

const XIcon = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export default function FilterChips({ options, selected, onChange, className = "" }: FilterChipsProps) {
  const { messages: { pagination } } = useI18n();
  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  };

  const clearAll = () => onChange([]);
  const hasActive = selected.length > 0;

  const activeLabel = selected.length === 0
    ? "No filters active"
    : `${selected.length} filter${selected.length > 1 ? "s" : ""} active`;

  return (
    <div
      role="group"
      aria-label="Filter options"
      className={`flex flex-wrap items-center gap-1.5 ${className}`}
    >
      {/* Announces filter state changes to screen readers */}
      <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {activeLabel}
      </span>
      {options.map((opt) => {
        const active = selected.includes(opt.id);
        return (
          <button
            key={opt.id}
            role="checkbox"
            aria-checked={active}
            onClick={() => toggle(opt.id)}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-[5px] whitespace-nowrap rounded-[20px] border-[0.5px] border-solid px-2.5 text-[13px] font-[inherit] outline-none transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)] ${active ? "border-[var(--dt-accent)] bg-[var(--dt-accent-soft)] text-[var(--dt-accent-text)]" : "border-[var(--dt-border)] bg-transparent text-[var(--dt-text-muted)] hover:border-[var(--dt-text-faint)] hover:text-[var(--dt-text-strong)]"}`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span className={`relative inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[9px] px-[5px] text-[11px] font-medium leading-none transition-colors duration-100 ${active ? "bg-[var(--dt-accent)] text-[var(--dt-on-accent)]" : "bg-[var(--dt-hover)] text-[var(--dt-text-muted)]"}`}>
                <span aria-hidden="true">{opt.count > 999 ? "999+" : opt.count}</span>
                <span className="sr-only">
                  {pagination.itemsCount.replace("{count}", String(opt.count))}
                </span>
              </span>
            )}
            {active && (
              <span className="ml-px inline-flex items-center opacity-70">
                <XIcon />
              </span>
            )}
          </button>
        );
      })}

      {/* Clear all — always visible when filters active */}
      {hasActive && (
        <button
          onClick={clearAll}
          aria-label={`Clear all ${selected.length} active filters`}
          className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-[20px] border-[0.5px] border-solid border-[var(--dt-border)] bg-transparent px-2.5 text-xs font-[inherit] text-[var(--dt-text-muted)] outline-none transition-colors duration-100 hover:border-[var(--negative)] hover:text-[var(--negative)] focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]"
        >
          Clear all
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--dt-border)] text-[10px] font-medium text-[var(--dt-text-muted)]">
            {selected.length}
          </span>
        </button>
      )}
    </div>
  );
}