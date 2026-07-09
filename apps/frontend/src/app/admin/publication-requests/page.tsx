"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  approvePublicationRequest,
  fetchPublicationRequests,
  rejectPublicationRequest,
  type PublicationRequest,
} from "@/lib/artistSeriesApi";

export default function AdminPublicationRequestsPage() {
  const { session, isReady } = useAuthSession();
  const [requests, setRequests] = useState<PublicationRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session || session.user.role !== "SUPER_ADMIN") return;
    setIsLoading(true);
    setError("");
    try {
      setRequests(await fetchPublicationRequests(session, statusFilter));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load publication requests.");
    } finally {
      setIsLoading(false);
    }
  }, [session, statusFilter]);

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
            <p className="mt-2 text-sm text-white/50">
              Publication approval is restricted to platform administrators.
            </p>
            <Link
              href={session ? "/dashboard" : "/wallet"}
              className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-bold text-white"
            >
              {session ? "Back to dashboard" : "Authenticate wallet"}
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const approve = async (requestId: string) => {
    if (!session) return;
    setError("");
    setNotice("");
    try {
      await approvePublicationRequest(session, requestId, "Approved for public listing.");
      setNotice("Publication request approved. Audit log recorded.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed.");
    }
  };

  const reject = async (requestId: string) => {
    if (!session) return;
    const reason = window.prompt("Reject reason");
    if (!reason?.trim()) return;
    setError("");
    setNotice("");
    try {
      await rejectPublicationRequest(session, requestId, reason.trim());
      setNotice("Publication request rejected. Audit log recorded.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rejection failed.");
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground">
      <GlobalNavigationBar
        isLoggedIn={Boolean(session)}
        ktnBalance={Number(session?.user.ktnBalance ?? 0)}
      />
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">
              Admin Review
            </p>
            <h1 className="mt-2 text-3xl font-black text-white">
              Publication Requests
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
              Review artist publication requests, approve public listing, and keep
              an operational audit trail.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void load()}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-bold text-white transition hover:border-primary/40 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-md border border-white/10 bg-background px-3 py-2 text-sm font-bold text-white outline-none"
            >
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        {error && <Notice tone="error">{error}</Notice>}
        {notice && <Notice tone="success">{notice}</Notice>}

        {isLoading ? (
          <div className="mt-6 h-52 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]" />
        ) : requests.length ? (
          <div className="mt-6 space-y-4">
            {requests.map((request) => {
              const checklist = toChecklistItems(request.checklist);
              return (
                <article
                  key={request.id}
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-black text-white">
                          {request.series.title}
                        </h2>
                        <Badge>{request.status}</Badge>
                        <Badge>{request.series.artistGroup.name}</Badge>
                      </div>
                      <p className="mt-2 text-sm text-white/45">
                        Requested by {request.requester.nickname} ·{" "}
                        {new Date(request.createdAt).toLocaleString()}
                      </p>
                      {request.reviewer && (
                        <p className="mt-1 text-sm text-white/45">
                          Reviewed by {request.reviewer.nickname} ·{" "}
                          {request.reviewedAt
                            ? new Date(request.reviewedAt).toLocaleString()
                            : "not reviewed"}
                        </p>
                      )}
                      {request.reason && (
                        <p className="mt-3 rounded-md border border-white/10 bg-background/50 p-3 text-sm leading-6 text-white/60">
                          {request.reason}
                        </p>
                      )}
                      {checklist.length > 0 && (
                        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          {checklist.map((item) => (
                            <div
                              key={item.key}
                              className="flex items-center gap-2 rounded-md border border-white/5 bg-white/[0.03] p-2 text-xs text-white/60"
                            >
                              {item.ok ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-green-300" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 text-red-300" />
                              )}
                              {item.key}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/admin/publication-requests/${request.id}`}
                        className="rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white"
                      >
                        Details
                      </Link>
                      {request.status === "PENDING" && (
                        <>
                        <button
                          type="button"
                          onClick={() => void approve(request.id)}
                          className="rounded-md bg-green-500 px-3 py-2 text-sm font-bold text-white transition hover:bg-green-400"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void reject(request.id)}
                          className="rounded-md border border-red-400/30 px-3 py-2 text-sm font-bold text-red-200 transition hover:bg-red-500/10"
                        >
                          Reject
                        </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 rounded-lg border border-dashed border-white/10 bg-white/[0.04] p-10 text-center">
            <p className="text-lg font-black text-white">
              No {statusFilter.toLowerCase()} publication requests
            </p>
          </div>
        )}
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
    (item): item is { key: string; ok: boolean } =>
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
