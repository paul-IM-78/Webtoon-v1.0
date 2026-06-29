"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Database, Play, RefreshCw } from "lucide-react";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  getWatchdogRuns,
  triggerWatchdog,
  type WatchdogRun,
} from "@/lib/opsApi";

export default function OpsNodesPage() {
  const { session, isReady } = useAuthSession();
  const [runs, setRuns] = useState<WatchdogRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const payload = await getWatchdogRuns(session);
      setRuns(payload.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load watchdog runs.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (isReady && session) refresh();
  }, [isReady, refresh, session]);

  async function handleTrigger() {
    if (!session) return;
    setRunning(true);
    setError(null);
    try {
      await triggerWatchdog(session);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Watchdog trigger failed.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl p-6 lg:p-10">
      <header className="mb-8 flex flex-col gap-4 border-b border-green-500/20 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-widest text-green-400">
            Node Status
          </h1>
          <p className="mt-2 text-sm text-green-500/60">
            Watchdog execution history and recovery controls.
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
            onClick={handleTrigger}
            className="inline-flex items-center gap-2 border border-yellow-500/30 px-3 py-2 text-xs font-bold uppercase text-yellow-300 hover:bg-yellow-500/10"
          >
            <Play className={`h-4 w-4 ${running ? "animate-pulse" : ""}`} />
            Trigger
          </button>
        </div>
      </header>

      {error ? (
        <div className="mb-5 border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          {error}
        </div>
      ) : null}

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <NodeCard icon={Database} label="Recorded runs" value={runs.length} />
        <NodeCard
          icon={Activity}
          label="Last status"
          value={runs[0]?.status ?? "No runs"}
        />
        <NodeCard
          icon={RefreshCw}
          label="Last duration"
          value={runs[0] ? `${runs[0].durationMs}ms` : "--"}
        />
      </div>

      <section className="border border-green-500/20 bg-black/40">
        <div className="grid grid-cols-[0.9fr_0.8fr_1.2fr_1fr] border-b border-green-500/20 px-4 py-3 text-xs uppercase tracking-widest text-green-500/60">
          <span>Run</span>
          <span>Status</span>
          <span>Summary</span>
          <span>Finished</span>
        </div>
        <div className="divide-y divide-green-500/10">
          {runs.map((run) => (
            <div
              key={run.id}
              className="grid grid-cols-[0.9fr_0.8fr_1.2fr_1fr] gap-3 px-4 py-3 text-sm"
            >
              <span className="font-mono text-green-200">{run.type}</span>
              <span
                className={
                  run.status === "SUCCESS" ? "text-green-300" : "text-red-300"
                }
              >
                {run.status}
              </span>
              <span className="truncate text-green-500/70">
                {Object.entries(run.summary)
                  .map(([key, value]) => `${key}: ${value}`)
                  .join(" / ")}
                {run.triggeredBy ? ` / by: ${run.triggeredBy}` : ""}
              </span>
              <span className="text-green-500/55">
                {new Date(run.finishedAt).toLocaleString()}
              </span>
            </div>
          ))}
          {!loading && runs.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-green-500/55">
              No watchdog runs recorded in the operations database.
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function NodeCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Activity;
  label: string;
  value: string | number;
}) {
  return (
    <div className="border border-green-500/20 bg-black/50 p-5">
      <div className="mb-3 flex items-center gap-2 text-xs uppercase tracking-widest text-green-500/60">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <div className="text-2xl font-black text-green-300">{value}</div>
    </div>
  );
}
