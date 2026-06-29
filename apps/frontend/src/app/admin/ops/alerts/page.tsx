"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, RefreshCw, RotateCcw, SearchCheck } from "lucide-react";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  acknowledgeOpsAlert,
  getFailedTransactions,
  getOpsAlerts,
  getStripeWebhookFailures,
  retryTransaction,
  updateOpsAlert,
  updateStripeWebhookOps,
  verifySolanaTransaction,
  type OpsAlert,
  type OpsAlertSeverity,
  type OpsAlertStatus,
  type OpsTransaction,
  type StripeWebhookFailure,
} from "@/lib/opsApi";

export default function OpsAlertsPage() {
  const { session, isReady } = useAuthSession();
  const [txFailures, setTxFailures] = useState<OpsTransaction[]>([]);
  const [webhookFailures, setWebhookFailures] = useState<StripeWebhookFailure[]>(
    [],
  );
  const [alerts, setAlerts] = useState<OpsAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) return;

    setLoading(true);
    setError(null);
    try {
      const [transactions, webhooks] = await Promise.all([
        getFailedTransactions(session),
        getStripeWebhookFailures(session),
      ]);
      const opsAlerts = await getOpsAlerts(session);
      setTxFailures(transactions.data);
      setWebhookFailures(webhooks.data);
      setAlerts(opsAlerts.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load alerts.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (isReady && session) refresh();
  }, [isReady, refresh, session]);

  async function runAction(id: string, action: "retry" | "verify") {
    if (!session) return;
    setActionId(id);
    setError(null);
    try {
      if (action === "retry") {
        await retryTransaction(session, id);
      } else {
        await verifySolanaTransaction(session, id);
      }
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setActionId(null);
    }
  }

  async function updateAlert(
    id: string,
    input: {
      status?: OpsAlertStatus;
      severity?: OpsAlertSeverity;
      assignee?: string | null;
      notes?: string | null;
    },
  ) {
    if (!session) return;
    setActionId(id);
    setError(null);
    try {
      await updateOpsAlert(session, id, input);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Alert update failed.");
    } finally {
      setActionId(null);
    }
  }

  async function ackAlert(id: string) {
    if (!session) return;
    setActionId(id);
    setError(null);
    try {
      await acknowledgeOpsAlert(session, id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Alert ack failed.");
    } finally {
      setActionId(null);
    }
  }

  async function updateWebhookAlert(
    paymentId: string,
    input: { status?: OpsAlertStatus; notes?: string | null },
  ) {
    if (!session) return;
    setActionId(paymentId);
    setError(null);
    try {
      await updateStripeWebhookOps(session, paymentId, input);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Webhook status update failed.");
    } finally {
      setActionId(null);
    }
  }

  const criticalCount = txFailures.length + webhookFailures.length;

  return (
    <div className="mx-auto max-w-7xl p-6 lg:p-10">
      <header className="mb-8 flex flex-col gap-4 border-b border-green-500/20 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-widest text-green-400">
            Security Alerts
          </h1>
          <p className="mt-2 text-sm text-green-500/60">
            Payment and Solana incidents that need operator review.
          </p>
        </div>
        <button
          onClick={refresh}
          className="inline-flex items-center gap-2 border border-green-500/30 px-3 py-2 text-xs font-bold uppercase text-green-400 hover:bg-green-500/10"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </header>

      {error ? (
        <div className="mb-5 border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          {error}
        </div>
      ) : null}

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <AlertCard label="Open incidents" value={criticalCount} tone="red" />
        <AlertCard label="Solana tx failures" value={txFailures.length} />
        <AlertCard label="Webhook failures" value={webhookFailures.length} />
      </div>

      <section className="mb-6 border border-green-500/20 bg-black/40">
        <SectionTitle title="Alert Operations Queue" />
        <div className="divide-y divide-green-500/10">
          {alerts.map((alert) => (
            <div key={alert.id} className="grid gap-3 p-4 lg:grid-cols-[1fr_160px_180px_160px] lg:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm text-green-200">
                    {alert.source}
                  </span>
                  <span className="text-xs text-yellow-200">{alert.severity}</span>
                  <span className="text-xs text-green-500/50">{alert.status}</span>
                </div>
                <p className="mt-1 truncate text-sm text-white">{alert.title}</p>
                <p className="mt-1 truncate text-xs text-green-500/45">
                  ref: {alert.refId ?? alert.id} / assignee: {alert.assignee ?? "Unassigned"}
                </p>
              </div>
              <select
                value={alert.status}
                onChange={(event) =>
                  updateAlert(alert.id, {
                    status: event.target.value as OpsAlertStatus,
                  })
                }
                className="h-9 border border-green-500/20 bg-black px-2 text-xs text-green-200"
              >
                {["OPEN", "ACKNOWLEDGED", "IN_PROGRESS", "RESOLVED", "DISMISSED"].map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              <select
                value={alert.severity}
                onChange={(event) =>
                  updateAlert(alert.id, {
                    severity: event.target.value as OpsAlertSeverity,
                  })
                }
                className="h-9 border border-green-500/20 bg-black px-2 text-xs text-green-200"
              >
                {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((severity) => (
                  <option key={severity} value={severity}>{severity}</option>
                ))}
              </select>
              <button
                onClick={() => ackAlert(alert.id)}
                disabled={actionId === alert.id}
                className="h-9 border border-yellow-500/30 px-3 text-xs font-bold uppercase text-yellow-300 hover:bg-yellow-500/10 disabled:opacity-50"
              >
                Acknowledge
              </button>
            </div>
          ))}
          {!loading && alerts.length === 0 ? <EmptyState /> : null}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="border border-red-500/20 bg-black/40">
          <SectionTitle title="Solana Tx Failures" />
          <div className="divide-y divide-red-500/10">
            {txFailures.map((tx) => (
              <div key={tx.id} className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-sm text-red-200">
                      {tx.id}
                    </div>
                    <div className="mt-1 truncate text-xs text-green-500/55">
                      {tx.lastError ?? "No error message captured."}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={() => runAction(tx.id, "retry")}
                      className="inline-flex h-8 w-8 items-center justify-center border border-green-500/30 text-green-400 hover:bg-green-500/10"
                      title="Retry"
                    >
                      <RotateCcw
                        className={`h-4 w-4 ${actionId === tx.id ? "animate-spin" : ""}`}
                      />
                    </button>
                    <button
                      onClick={() => runAction(tx.id, "verify")}
                      className="inline-flex h-8 w-8 items-center justify-center border border-yellow-500/30 text-yellow-300 hover:bg-yellow-500/10"
                      title="Manual verify"
                    >
                      <SearchCheck className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {!loading && txFailures.length === 0 ? <EmptyState /> : null}
          </div>
        </section>

        <section className="border border-yellow-500/20 bg-black/40">
          <SectionTitle title="Payment Webhook Failures" />
          <div className="divide-y divide-yellow-500/10">
            {webhookFailures.map((payment) => (
              <div key={payment.id} className="p-4 text-sm">
                <div className="flex justify-between gap-4">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-yellow-100">
                      {payment.externalTxId ?? payment.id}
                    </div>
                    <div className="mt-1 truncate text-xs text-green-500/55">
                      {payment.episode?.series?.title ?? "Unknown series"} /{" "}
                      {payment.episode?.title ?? "Unknown episode"}
                    </div>
                    <div className="mt-1 text-xs text-green-500/45">
                      {payment.user?.email ?? "Unknown user"}
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-xs text-yellow-200">
                    <div>{payment.status}</div>
                    <div className="mt-1 text-green-500/50">
                      {new Date(payment.updatedAt).toLocaleString()}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button
                        onClick={() =>
                          updateWebhookAlert(payment.id, {
                            status: "IN_PROGRESS",
                          })
                        }
                        className="border border-green-500/20 px-2 py-1 text-green-300"
                      >
                        Triage
                      </button>
                      <button
                        onClick={() =>
                          updateWebhookAlert(payment.id, {
                            status: "RESOLVED",
                          })
                        }
                        className="border border-yellow-500/20 px-2 py-1 text-yellow-300"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {!loading && webhookFailures.length === 0 ? <EmptyState /> : null}
          </div>
        </section>
      </div>
    </div>
  );
}

function AlertCard({
  label,
  value,
  tone = "green",
}: {
  label: string;
  value: number;
  tone?: "green" | "red";
}) {
  return (
    <div
      className={`border bg-black/50 p-5 ${
        tone === "red" ? "border-red-500/30" : "border-green-500/20"
      }`}
    >
      <div className="mb-3 flex items-center gap-2 text-xs uppercase tracking-widest text-green-500/60">
        <AlertTriangle className="h-4 w-4" />
        {label}
      </div>
      <div className={tone === "red" ? "text-4xl font-black text-red-300" : "text-4xl font-black text-green-300"}>
        {value}
      </div>
    </div>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <div className="border-b border-current/10 px-4 py-3 text-xs font-bold uppercase tracking-widest text-green-400">
      {title}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="px-4 py-10 text-center text-sm text-green-500/55">
      No open alerts.
    </div>
  );
}
