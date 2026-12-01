import {
  getActiveIntlLocale,
  getActiveLocale,
  subscribeToLocaleChange,
} from "@/lib/i18n/locale-state";
import { dictionaries } from "@/lib/i18n/messages";

const numberFormatCache = new Map<string, Intl.NumberFormat>();
const dateTimeFormatCache = new Map<string, Intl.DateTimeFormat>();

export function clearFormatterCache(): void {
  numberFormatCache.clear();
  dateTimeFormatCache.clear();
}

subscribeToLocaleChange(() => {
  clearFormatterCache();
});

function buildCacheKey(
  locale: string,
  options?: Record<string, unknown>,
): string {
  if (!options) {
    return locale;
  }

  const entries = Object.entries(options)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));

  if (entries.length === 0) {
    return locale;
  }

  return `${locale}|${JSON.stringify(entries)}`;
}

function getCachedNumberFormat(
  options?: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const locale = getActiveIntlLocale();
  const key = buildCacheKey(
    locale,
    options as Record<string, unknown> | undefined,
  );
  let formatter = numberFormatCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    numberFormatCache.set(key, formatter);
  }
  return formatter;
}

function getCachedDateTimeFormat(
  options?: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const locale = getActiveIntlLocale();
  const key = buildCacheKey(
    locale,
    options as Record<string, unknown> | undefined,
  );
  let formatter = dateTimeFormatCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    dateTimeFormatCache.set(key, formatter);
  }
  return formatter;
}

const CURRENCY_OPTIONS: Intl.NumberFormatOptions = {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

const PERCENT_OPTIONS: Intl.NumberFormatOptions = {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
};

// Spec (Issue 468): 2–4 dp for APY.
const APY_OPTIONS: Intl.NumberFormatOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
};

const PRECISE_CURRENCY_OPTIONS: Intl.NumberFormatOptions = {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
};

const COMPACT_CURRENCY_OPTIONS: Intl.NumberFormatOptions = {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
};

const TIMESTAMP_OPTIONS: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

function getCurrencyFormatter() {
  return getCachedNumberFormat(CURRENCY_OPTIONS);
}

function getPercentFormatter() {
  return getCachedNumberFormat(PERCENT_OPTIONS);
}

function getApyFormatter() {
  return getCachedNumberFormat(APY_OPTIONS);
}

function getPreciseCurrencyFormatter() {
  return getCachedNumberFormat(PRECISE_CURRENCY_OPTIONS);
}

function getTimestampFormatter() {
  return getCachedDateTimeFormat(TIMESTAMP_OPTIONS);
}

export function formatCurrency(value: number, overrides?: FormatOverrides): string {
  return getCurrencyFormatter(overrides).format(value);
}

export function formatSignedCurrency(value: number, overrides?: FormatOverrides): string {
  const absoluteValue = getCurrencyFormatter(overrides).format(Math.abs(value));
  const roundedValue = Number(value.toFixed(2));

  if (roundedValue > 0) {
    return `+${absoluteValue}`;
  }

  if (roundedValue < 0) {
    return `-${absoluteValue}`;
  }

  return absoluteValue;
}

export function formatPercent(value: number): string {
  return `${getPercentFormatter().format(value)}%`;
}

export function formatSignedPercent(value: number): string {
  const absoluteValue = `${getPercentFormatter().format(Math.abs(value))}%`;
  const roundedValue = Number(value.toFixed(1));

  if (roundedValue > 0) {
    return `+${absoluteValue}`;
  }

  if (roundedValue < 0) {
    return `-${absoluteValue}`;
  }

  return absoluteValue;
}

/**
 * Sign of a numeric value, used by formatted-value UI helpers to pick the
 * spec colour: positive → green, negative → red, zero → neutral.
 */
export type NumericSign = "positive" | "negative" | "zero";

export function numericSign(value: number): NumericSign {
  if (value > 0) return "positive";
  if (value < 0) return "negative";
  return "zero";
}

/**
 * Full-precision, locale-aware currency string for tooltips. Keeps up to 8
 * fraction digits so the underlying value is never silently truncated.
 */
export function formatCurrencyPrecise(value: number, overrides?: FormatOverrides): string {
  return getPreciseCurrencyFormatter(overrides).format(value);
}

/**
 * APY/yield string with 2–4 dp (Issue 468 spec). Trailing precision past 2 dp
 * is preserved; values are not padded beyond what they carry.
 */
export function formatApy(value: number): string {
  return `${getApyFormatter().format(value)}%`;
}

/**
 * Locale-aware APY range (e.g. "4.00%–6.00%") from a min/max pair.
 */
export function formatApyRange(min: number, max: number): string {
  return `${formatApy(min)}–${formatApy(max)}`;
}

/**
 * Compact currency for dense widgets (e.g. $12.3K). Locale-aware.
 */
export function formatCompactCurrency(value: number): string {
  return getCachedNumberFormat(COMPACT_CURRENCY_OPTIONS).format(value);
}

export function formatTimestamp(value: string): string {
  return getTimestampFormatter().format(new Date(value));
}

export function formatSyncLabel(value: string): string {
  const prefix = dictionaries[getActiveLocale()].formatters.updatedPrefix;
  return `${prefix} ${getTimestampFormatter().format(new Date(value))}`;
}

function getDateFormatter(options?: Intl.DateTimeFormatOptions) {
  return getCachedDateTimeFormat({
    month: "short",
    day: "numeric",
    year: "numeric",
    ...options,
  });
}

function getNumberFormatter(options?: Intl.NumberFormatOptions) {
  return getCachedNumberFormat(options);
}

export function formatDate(value: string | Date, options?: Intl.DateTimeFormatOptions): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return getDateFormatter(options).format(date);
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return getNumberFormatter(options).format(value);
}
