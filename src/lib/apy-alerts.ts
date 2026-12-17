import type { ApyAlertPreference, NotificationPreferences } from "@/lib/mock-preferences";
import type { Notification } from "@/lib/mock-notifications";

export const DEFAULT_APY_ALERT: ApyAlertPreference = { enabled: false, threshold: 5 };

/** The notification to raise for this APY, or null. One id per day and threshold. */
export function buildApyAlert(
  apy: number,
  preferences: NotificationPreferences,
  now: Date = new Date(),
): Notification | null {
  const alert = preferences.apyAlert ?? DEFAULT_APY_ALERT;
  if (!alert.enabled || !preferences.channels.inApp) return null;
  if (!Number.isFinite(apy) || apy <= 0 || apy >= alert.threshold) return null;

  return {
    id: `apy-alert-${now.toISOString().slice(0, 10)}-${alert.threshold}`,
    title: "APY below your threshold",
    message: `Your active strategy's APY is ${apy.toFixed(2)}%, below your ${alert.threshold}% alert.`,
    timestamp: now.toISOString(),
    status: "warning",
    isRead: false,
    action: { label: "Review strategy", href: "/dashboard/strategy" },
  };
}
