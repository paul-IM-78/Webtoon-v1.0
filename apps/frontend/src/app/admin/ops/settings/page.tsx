"use client";

import { useCallback, useEffect, useState } from "react";
import type React from "react";
import { RefreshCw, Save, Settings, ShieldCheck, Webhook } from "lucide-react";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  getOpsSettings,
  updateOpsSettings,
  type OpsAlertSeverity,
  type OpsSettings,
} from "@/lib/opsApi";

const severityOptions: OpsAlertSeverity[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export default function OpsSettingsPage() {
  const { session, isReady } = useAuthSession();
  const [settings, setSettings] = useState<OpsSettings | null>(null);
  const [ignoredEventsText, setIgnoredEventsText] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) return;

    setLoading(true);
    setError(null);
    try {
      const payload = await getOpsSettings(session);
      setSettings(payload.data);
      setIgnoredEventsText(payload.data.webhookPolicy.ignoredEventTypes.join(", "));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (isReady && session) void refresh();
  }, [isReady, refresh, session]);

  async function saveSettings() {
    if (!session || !settings) return;

    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const nextSettings: OpsSettings = {
        ...settings,
        webhookPolicy: {
          ...settings.webhookPolicy,
          ignoredEventTypes: ignoredEventsText
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        },
      };
      const payload = await updateOpsSettings(session, nextSettings);
      setSettings(payload.data);
      setIgnoredEventsText(payload.data.webhookPolicy.ignoredEventTypes.join(", "));
      setMessage("Settings saved and audit log recorded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  const update = <K extends keyof OpsSettings>(
    key: K,
    value: OpsSettings[K],
  ) => {
    setSettings((current) => (current ? { ...current, [key]: value } : current));
  };

  if (loading && !settings) {
    return (
      <div className="mx-auto max-w-6xl p-6 lg:p-10">
        <div className="h-40 animate-pulse border border-green-500/20 bg-black/40" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl p-6 lg:p-10">
      <header className="mb-8 flex flex-col gap-4 border-b border-green-500/20 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-widest text-green-400">
            Settings
          </h1>
          <p className="mt-2 text-sm text-green-500/60">
            Live operations policy. Every save is written to the audit log.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={refresh}
            className="inline-flex items-center gap-2 border border-green-500/30 px-3 py-2 text-xs font-bold uppercase text-green-400 hover:bg-green-500/10"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            onClick={saveSettings}
            disabled={!settings || saving}
            className="inline-flex items-center gap-2 border border-yellow-500/30 px-3 py-2 text-xs font-bold uppercase text-yellow-300 hover:bg-yellow-500/10 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Save
          </button>
        </div>
      </header>

      {error ? (
        <div className="mb-5 border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="mb-5 border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-200">
          {message}
        </div>
      ) : null}

      {settings ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel icon={Settings} title="Watchdog Threshold">
            <NumberField
              label="Stale threshold minutes"
              value={settings.watchdog.staleThresholdMinutes}
              min={1}
              max={1440}
              onChange={(value) =>
                update("watchdog", {
                  ...settings.watchdog,
                  staleThresholdMinutes: value,
                })
              }
            />
            <NumberField
              label="Retrying extra minutes"
              value={settings.watchdog.retryingExtraMinutes}
              min={0}
              max={1440}
              onChange={(value) =>
                update("watchdog", {
                  ...settings.watchdog,
                  retryingExtraMinutes: value,
                })
              }
            />
            <NumberField
              label="Scan limit"
              value={settings.watchdog.scanLimit}
              min={1}
              max={500}
              onChange={(value) =>
                update("watchdog", { ...settings.watchdog, scanLimit: value })
              }
            />
          </Panel>

          <Panel icon={RefreshCw} title="Retry Policy">
            <NumberField
              label="Transaction max retries"
              value={settings.retryPolicy.maxRetries}
              min={0}
              max={20}
              onChange={(value) =>
                update("retryPolicy", {
                  ...settings.retryPolicy,
                  maxRetries: value,
                })
              }
            />
            <NumberField
              label="BullMQ attempts"
              value={settings.retryPolicy.bullmqAttempts}
              min={1}
              max={25}
              onChange={(value) =>
                update("retryPolicy", {
                  ...settings.retryPolicy,
                  bullmqAttempts: value,
                })
              }
            />
            <NumberField
              label="Backoff initial delay ms"
              value={settings.retryPolicy.backoffInitialDelayMs}
              min={100}
              max={600000}
              onChange={(value) =>
                update("retryPolicy", {
                  ...settings.retryPolicy,
                  backoffInitialDelayMs: value,
                })
              }
            />
          </Panel>

          <Panel icon={ShieldCheck} title="Alert Rules">
            <ToggleField
              label="Auto-create alerts"
              checked={settings.alertRules.autoCreateAlerts}
              onChange={(checked) =>
                update("alertRules", {
                  ...settings.alertRules,
                  autoCreateAlerts: checked,
                })
              }
            />
            <SeverityField
              label="Solana failed severity"
              value={settings.alertRules.solanaFailureSeverity}
              onChange={(value) =>
                update("alertRules", {
                  ...settings.alertRules,
                  solanaFailureSeverity: value,
                })
              }
            />
            <SeverityField
              label="Solana retrying severity"
              value={settings.alertRules.solanaRetryingSeverity}
              onChange={(value) =>
                update("alertRules", {
                  ...settings.alertRules,
                  solanaRetryingSeverity: value,
                })
              }
            />
            <SeverityField
              label="Webhook failure severity"
              value={settings.alertRules.webhookFailureSeverity}
              onChange={(value) =>
                update("alertRules", {
                  ...settings.alertRules,
                  webhookFailureSeverity: value,
                })
              }
            />
          </Panel>

          <Panel icon={Webhook} title="Webhook Policy">
            <ToggleField
              label="Retry failed webhooks"
              checked={settings.webhookPolicy.retryFailedWebhooks}
              onChange={(checked) =>
                update("webhookPolicy", {
                  ...settings.webhookPolicy,
                  retryFailedWebhooks: checked,
                })
              }
            />
            <NumberField
              label="Max retry attempts"
              value={settings.webhookPolicy.maxRetryAttempts}
              min={0}
              max={20}
              onChange={(value) =>
                update("webhookPolicy", {
                  ...settings.webhookPolicy,
                  maxRetryAttempts: value,
                })
              }
            />
            <NumberField
              label="Retry delay minutes"
              value={settings.webhookPolicy.retryDelayMinutes}
              min={1}
              max={1440}
              onChange={(value) =>
                update("webhookPolicy", {
                  ...settings.webhookPolicy,
                  retryDelayMinutes: value,
                })
              }
            />
            <label className="block">
              <span className="text-xs uppercase tracking-widest text-green-500/60">
                Ignored event types
              </span>
              <input
                value={ignoredEventsText}
                onChange={(event) => setIgnoredEventsText(event.target.value)}
                placeholder="invoice.created, customer.updated"
                className="mt-2 h-10 w-full border border-green-500/20 bg-black px-3 text-sm text-green-200 outline-none focus:border-green-400"
              />
            </label>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}

function Panel({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Settings;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-green-500/20 bg-black/45 p-5">
      <div className="mb-5 flex items-center gap-3">
        <Icon className="h-5 w-5 text-green-300" />
        <h2 className="text-sm font-bold uppercase tracking-widest text-green-300">
          {title}
        </h2>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs uppercase tracking-widest text-green-500/60">
        {label}
      </span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 h-10 w-full border border-green-500/20 bg-black px-3 text-sm text-green-200 outline-none focus:border-green-400"
      />
    </label>
  );
}

function SeverityField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: OpsAlertSeverity;
  onChange: (value: OpsAlertSeverity) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs uppercase tracking-widest text-green-500/60">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as OpsAlertSeverity)}
        className="mt-2 h-10 w-full border border-green-500/20 bg-black px-3 text-sm text-green-200 outline-none focus:border-green-400"
      >
        {severityOptions.map((severity) => (
          <option key={severity} value={severity}>
            {severity}
          </option>
        ))}
      </select>
    </label>
  );
}

function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 border border-green-500/10 bg-black/40 px-3 py-3">
      <span className="text-xs uppercase tracking-widest text-green-500/60">
        {label}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 accent-green-500"
      />
    </label>
  );
}
