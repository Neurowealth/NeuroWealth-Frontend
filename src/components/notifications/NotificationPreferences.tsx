import React from "react";
import { useNotificationPreferences } from "@/hooks/useNotificationPreferences";
import { Switch } from "@/components/ui/Switch";
import { analytics } from "@/lib/analytics";
import { useI18n } from "@/contexts/I18nContext";
import { DEFAULT_APY_ALERT } from "@/lib/apy-alerts";

const APY_COPY = {
  en: { heading: "Market alerts", toggle: "APY drop alert", threshold: "Alert below APY (%)" },
  fr: { heading: "Alertes de marché", toggle: "Alerte de baisse d'APY", threshold: "Alerter sous un APY de (%)" },
};

export function NotificationPreferencesUI() {
  const { preferences, updatePreference, updateApyAlert } = useNotificationPreferences();
  const { messages, locale } = useI18n();
  const apy = APY_COPY[locale];
  const apyAlert = preferences.apyAlert ?? DEFAULT_APY_ALERT;
  const t = messages.notificationPreferences;

  const handleUpdate = (section: "categories" | "channels", key: string, value: boolean) => {
    updatePreference(section, key, value);
    analytics.track("preference_update", { section, key, value });
  };

  return (
    <div className="p-4 flex flex-col gap-6">
      <section>
        <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">
          {t.categoriesHeading}
        </h4>
        <div className="flex flex-col gap-1">
          <Switch
            label={t.transactions}
            checked={preferences.categories.transactions}
            onChange={(val) => handleUpdate("categories", "transactions", val)}
          />
          <Switch
            label={t.systemEvents}
            checked={preferences.categories.system}
            onChange={(val) => handleUpdate("categories", "system", val)}
          />
          <Switch
            label={t.promotions}
            checked={preferences.categories.promotions}
            onChange={(val) => handleUpdate("categories", "promotions", val)}
          />
        </div>
      </section>

      <section className="border-t border-white/5 pt-4">
        <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">
          {t.channelsHeading}
        </h4>
        <div className="flex flex-col gap-1">
          <Switch
            label={t.inApp}
            checked={preferences.channels.inApp}
            onChange={(val) => handleUpdate("channels", "inApp", val)}
          />
          <Switch
            label={t.emailDigest}
            checked={preferences.channels.email}
            onChange={(val) => handleUpdate("channels", "email", val)}
          />
          <Switch
            label={t.push}
            checked={preferences.channels.push}
            onChange={(val) => handleUpdate("channels", "push", val)}
          />
        </div>
      </section>

      <section className="border-t border-white/5 pt-4">
        <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">
          {apy.heading}
        </h4>
        <Switch
          label={apy.toggle}
          checked={apyAlert.enabled}
          onChange={(enabled) => updateApyAlert({ ...apyAlert, enabled })}
        />
        {apyAlert.enabled && (
          <label className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-300">
            {apy.threshold}
            <input
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={apyAlert.threshold}
              onChange={(event) =>
                updateApyAlert({ ...apyAlert, threshold: Number(event.target.value) })
              }
              className="w-20 rounded border border-white/10 bg-transparent px-2 py-1"
            />
          </label>
        )}
      </section>
    </div>
  );
}
