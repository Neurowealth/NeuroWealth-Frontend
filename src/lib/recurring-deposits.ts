import { STORAGE_KEYS } from "@/lib/storage-keys";

export type Cadence = "weekly" | "monthly";

/** Record a backend can replay. Nothing executes it on the client. */
export interface RecurringDeposit {
  id: string;
  amount: number;
  cadence: Cadence;
  createdAt: string;
  nextRunAt: string;
}

/** Next run one week or one calendar month later, clamped to the month's end. */
export function nextRunDate(from: Date, cadence: Cadence): Date {
  const next = new Date(from);
  if (cadence === "weekly") {
    next.setUTCDate(next.getUTCDate() + 7);
    return next;
  }
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

export function loadRecurringDeposits(): RecurringDeposit[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECURRING_DEPOSITS) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function save(items: RecurringDeposit[]): RecurringDeposit[] {
  localStorage.setItem(STORAGE_KEYS.RECURRING_DEPOSITS, JSON.stringify(items));
  return items;
}

/** `id` is the deposit reference, so the same deposit is never scheduled twice. */
export function addRecurringDeposit(
  id: string,
  amount: number,
  cadence: Cadence,
  now: Date = new Date(),
): RecurringDeposit[] {
  const items = loadRecurringDeposits();
  if (items.some((item) => item.id === id) || !(amount > 0)) return items;
  return save([
    ...items,
    {
      id,
      amount,
      cadence,
      createdAt: now.toISOString(),
      nextRunAt: nextRunDate(now, cadence).toISOString(),
    },
  ]);
}

export function removeRecurringDeposit(id: string): RecurringDeposit[] {
  return save(loadRecurringDeposits().filter((item) => item.id !== id));
}
