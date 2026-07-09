"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, FileSearch, RefreshCw, XCircle } from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  approvePublicationRequest,
  fetchPublicationRequest,
  rejectPublicationRequest,
  type PublicationRequest,
} from "@/lib/artistSeriesApi";

interface PageProps {
  params: Promise<{ requestId: string }>;
}

export default function AdminPublicationRequestDetailPage({ params }: PageProps) {
  const { session, isReady } = useAuthSession();
  const [requestId, setRequestId] = useState("");
  const [request, setRequest] = useState<PublicationRequest | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    void params.then((resolved) => setRequestId(resolved.requestId));
  }, [params]);

  const load = useCallback(async () => {
    if (!session || session.user.role !== "SUPER_ADMIN" || !requestId) return;
    setIsLoading(true);
    setError("");
    try {
      setRequest(await fetchPublicationRequest(session, requestId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load publication request.");
    } finally {
      setIsLoading(false);
    }
  }, [requestId, session]);

  useEffect(() => {
    if (isReady) void load();
  }, [isReady, load]);

  if (isReady && (!session || session.user.role !== "SUPER_ADMIN")) {
    return (
      <main className="min-h-screen bg-background text-foreground">
        <GlobalNavigationBar isLoggedIn={Boolean(session)} />
        <section className="mx-auto max-w-3xl px-4 pb-16 pt-28 text-center">
          <div className="rounded-lg border border-white/10 bg-white/[0.04] p-8">
            <h1 className="text-2xl font-black text-white">SUPER_ADMIN required</h1>
          </div>
        </section>
      </main>
    );
  }

  const approve = async () => {
    if (!session || !request) return;
    setError("");
    setNotice("");
    try {
      await approvePublicationRequest(session, request.id, "Approved from detail review.");
      setNotice("Publication request approved.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed.");
    }
  };

  const reject = async () => {
    if (!session || !request) return;
    const reason = window.prompt("Reject reason");
    if (!reason?.trim()) return;
    setError("");
    setNotice("");
    try {
      await rejectPublicationRequest(session, request.id, reason.trim());
      setNotice("Publication request rejected.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rejection failed.");
    }
  };

  const checklist = toChecklistItems(request?.checklist);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <GlobalNavigationBar
        isLoggedIn={Boolean(session)}
        ktnBalance={Number(session?.user.ktnBalance ?? 0)}
      />
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Link
              href="/admin/publication-requests"
              className="inline-flex items-center gap-2 text-sm font-bold text-white/50 transition hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to requests
            </Link>
            <p className="mt-4 text-xs font-black uppercase tracking-[0.18em] text-primary">
              Publication Detail
            </p>
            <h1 className="mt-2 text-3xl font-black text-white">
              {request?.series.title ?? "Publication request"}
            </h1>
            <p className="mt-2 text-sm text-white/50">
              Checklist, review result, and operational audit history.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-bold text-white transition hover:border-primary/40 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {error && <Notice tone="error">{error}</Notice>}
        {notice && <Notice tone="success">{notice}</Notice>}

        {isLoading && !request ? (
          <div className="mt-6 h-80 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]" />
        ) : request ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
            <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{request.status}</Badge>
                <Badge>{request.series.artistGroup.name}</Badge>
                <Badge>Requested by {request.requester.nickname}</Badge>
              </div>
              {request.reason && (
                <p className="mt-4 rounded-md border border-white/10 bg-background/50 p-4 text-sm leading-6 text-white/65">
                  {request.reason}
                </p>
              )}
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {checklist.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-start gap-3 rounded-md border border-white/10 bg-background/50 p-3"
                  >
                    {item.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-green-300" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 text-red-300" />
                    )}
                    <div>
                      <p className="text-sm font-bold text-white">{item.key}</p>
                      {item.detail && <p className="mt-1 text-xs text-white/40">{item.detail}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <aside className="space-y-4">
              <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
                <h2 className="text-lg font-black text-white">Review actions</h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={`/webtoon/${request.series.id}`}
                    className="inline-flex items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white"
                  >
                    <FileSearch className="h-4 w-4" />
                    Preview series
                  </Link>
                  {request.status === "PENDING" && (
                    <>
                      <button
                        type="button"
                        onClick={() => void approve()}
                        className="rounded-md bg-green-500 px-3 py-2 text-sm font-bold text-white transition hover:bg-green-400"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void reject()}
                        className="rounded-md border border-red-400/30 px-3 py-2 text-sm font-bold text-red-200 transition hover:bg-red-500/10"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </section>

              <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
                <h2 className="text-lg font-black text-white">Audit log</h2>
                <div className="mt-4 space-y-3">
                  {request.auditLogs?.length ? (
                    request.auditLogs.map((log) => (
                      <div key={log.id} className="rounded-md border border-white/10 bg-background/50 p-3">
                        <p className="text-sm font-bold text-white">{log.action}</p>
                        <p className="mt-1 text-xs text-white/40">
                          {log.actorEmail ?? "system"} · {new Date(log.createdAt).toLocaleString()}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-white/45">No audit records yet.</p>
                  )}
                </div>
              </section>
            </aside>
          </div>
        ) : null}
      </section>
    </main>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-1 text-xs font-bold text-white/65">
      {children}
    </span>
  );
}

function toChecklistItems(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is { key: string; ok: boolean; detail?: string } =>
      typeof item === "object" &&
      item !== null &&
      "key" in item &&
      "ok" in item &&
      typeof (item as { key: unknown }).key === "string" &&
      typeof (item as { ok: unknown }).ok === "boolean",
  );
}

function Notice({ tone, children }: { tone: "error" | "success"; children: React.ReactNode }) {
  return (
    <div
      className={`mt-6 rounded-lg border p-4 text-sm ${
        tone === "error"
          ? "border-red-400/25 bg-red-500/10 text-red-200"
          : "border-green-400/25 bg-green-500/10 text-green-200"
      }`}
    >
      {children}
    </div>
  );
}
