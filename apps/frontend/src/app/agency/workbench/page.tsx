"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ListFilter,
  RefreshCw,
  Search,
  Users,
  WalletCards,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  approveSettlement,
  fetchAgencyWorkbenchData,
  rejectSettlement,
  type AgencyWorkbenchResponse,
  type AgencyWorkbenchSettlement,
} from "@/lib/dashboardApi";

type TabKey = "groups" | "artists" | "settlements";

const tabs: Array<{ key: TabKey; label: string; icon: LucideIcon }> = [
  { key: "groups", label: "Group Performance", icon: BarChart3 },
  { key: "artists", label: "Artists", icon: Users },
  { key: "settlements", label: "Settlement Queue", icon: WalletCards },
];

export default function AgencyWorkbenchPage() {
  return (
    <Suspense fallback={<LoadingShell />}>
      <AgencyWorkbenchContent />
    </Suspense>
  );
}

function AgencyWorkbenchContent() {
  const { session, isReady } = useAuthSession();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<TabKey>(
    isTabKey(requestedTab) ? requestedTab : "groups",
  );
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [selectedAgencyId, setSelectedAgencyId] = useState(
    searchParams.get("agencyId") ?? "",
  );
  const [data, setData] = useState<AgencyWorkbenchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session || session.user.role !== "AGENCY_ADMIN") return;

    setIsLoading(true);
    setError(null);
    try {
      setData(
        await fetchAgencyWorkbenchData(session, {
          q: query.trim() || undefined,
          agencyId: selectedAgencyId || undefined,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load agency workbench.");
    } finally {
      setIsLoading(false);
    }
  }, [query, selectedAgencyId, session]);

  useEffect(() => {
    if (isReady) void refresh();
  }, [isReady, refresh]);

  useEffect(() => {
    if (isTabKey(requestedTab)) setActiveTab(requestedTab);
  }, [requestedTab]);

  const handleApprove = async (settlementId: string) => {
    if (!session) return;
    setIsMutating(settlementId);
    setError(null);
    try {
      await approveSettlement(session, settlementId);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve settlement.");
    } finally {
      setIsMutating(null);
    }
  };

  const handleReject = async (settlementId: string) => {
    if (!session) return;
    const reason = window.prompt("Reject reason");
    if (!reason || reason.trim().length < 3) return;

    setIsMutating(settlementId);
    setError(null);
    try {
      await rejectSettlement(session, settlementId, reason.trim());
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject settlement.");
    } finally {
      setIsMutating(null);
    }
  };

  const agencyOptions = useMemo(() => data?.agencies ?? [], [data]);

  if (!isReady) {
    return <LoadingShell />;
  }

  if (!session || session.user.role !== "AGENCY_ADMIN") {
    return (
      <main className="min-h-screen bg-background text-foreground">
        <GlobalNavigationBar
          isLoggedIn={Boolean(session)}
          ktnBalance={Number(session?.user.ktnBalance ?? 0)}
        />
        <section className="mx-auto max-w-3xl px-4 pb-16 pt-28 text-center">
          <div className="rounded-lg border border-white/10 bg-white/[0.04] p-8">
            <AlertCircle className="mx-auto h-10 w-10 text-yellow-300" />
            <h1 className="mt-4 text-2xl font-black text-white">
              Agency workbench requires an AGENCY_ADMIN account
            </h1>
            <p className="mt-2 text-sm text-white/50">
              Sign in with the AGENCY_ADMIN development session to manage groups,
              artist performance, and settlement approvals.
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
              Agency Console
            </p>
            <h1 className="mt-2 text-3xl font-black text-white">
              Agency Workbench
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">
              Review agency-scoped artist groups, search creator performance,
              and handle pending settlement approvals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-bold text-white transition hover:border-primary/40 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Metric label="Groups" value={data?.summary.artistGroupsCount ?? "--"} tone="text-primary" />
          <Metric label="Artists" value={data?.summary.artistCount ?? "--"} tone="text-secondary" />
          <Metric label="Reads" value={data ? data.summary.reads.toLocaleString() : "--"} tone="text-white" />
          <Metric
            label="Revenue"
            value={data ? `$${Number(data.summary.revenueUsd).toLocaleString()}` : "--"}
            tone="text-green-400"
          />
          <Metric
            label="Pending"
            value={data?.summary.pendingSettlements ?? "--"}
            tone="text-yellow-300"
          />
        </div>

        <div className="mt-6 grid gap-3 rounded-lg border border-white/10 bg-white/[0.04] p-4 lg:grid-cols-[1fr_220px_auto]">
          <label className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search group, artist, or series"
              className="h-11 w-full rounded-md border border-white/10 bg-background pl-9 pr-3 text-sm text-white outline-none transition focus:border-primary/50"
            />
          </label>
          <select
            value={selectedAgencyId}
            onChange={(event) => setSelectedAgencyId(event.target.value)}
            className="h-11 rounded-md border border-white/10 bg-background px-3 text-sm text-white outline-none transition focus:border-primary/50"
          >
            <option value="">All agencies</option>
            {agencyOptions.map((agency) => (
              <option key={agency.id} value={agency.id}>
                {agency.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-black text-white"
          >
            <ListFilter className="h-4 w-4" />
            Apply
          </button>
        </div>

        {error && (
          <div className="mt-6 rounded-lg border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-100">
            {error}
          </div>
        )}

        <div className="mt-6 flex gap-2 overflow-x-auto border-b border-white/10 pb-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-bold transition ${
                  selected
                    ? "bg-primary text-white"
                    : "bg-white/[0.04] text-white/55 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          {isLoading && !data ? (
            <LoadingGrid />
          ) : activeTab === "groups" ? (
            <GroupsTab data={data} />
          ) : activeTab === "artists" ? (
            <ArtistsTab data={data} />
          ) : (
            <SettlementsTab
              data={data}
              isMutating={isMutating}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          )}
        </div>
      </section>
    </main>
  );
}

function GroupsTab({ data }: { data: AgencyWorkbenchResponse | null }) {
  if (!data?.artistGroups.length) return <EmptyState label="No artist groups found." />;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {data.artistGroups.map((group) => (
        <section key={group.id} className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/35">
                {group.agency?.name ?? "Unassigned agency"}
              </p>
              <h2 className="mt-1 text-xl font-black text-white">{group.name}</h2>
            </div>
            <span className="rounded-md border border-yellow-300/20 bg-yellow-300/10 px-2 py-1 text-xs font-black text-yellow-200">
              {group.pendingSettlementCount} pending
            </span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <MiniMetric label="Revenue" value={`$${Number(group.revenueUsd).toLocaleString()}`} />
            <MiniMetric label="Reads" value={group.reads.toLocaleString()} />
            <MiniMetric label="Purchases" value={group.purchases.toLocaleString()} />
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.12em] text-white/35">
                <tr>
                  <th className="py-2">Series</th>
                  <th className="py-2">Episodes</th>
                  <th className="py-2">Reads</th>
                  <th className="py-2">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {group.series.map((series) => (
                  <tr key={series.id}>
                    <td className="py-3 font-bold text-white">{series.title}</td>
                    <td className="py-3 text-white/60">{series.episodeCount}</td>
                    <td className="py-3 text-white/60">{series.reads.toLocaleString()}</td>
                    <td className="py-3 text-green-300">${Number(series.revenueUsd).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

function ArtistsTab({ data }: { data: AgencyWorkbenchResponse | null }) {
  if (!data?.artists.length) return <EmptyState label="No artists found." />;

  return (
    <div className="overflow-x-auto rounded-lg border border-white/10 bg-white/[0.04]">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead className="border-b border-white/10 text-xs uppercase tracking-[0.12em] text-white/35">
          <tr>
            <th className="px-4 py-3">Artist</th>
            <th className="px-4 py-3">Group</th>
            <th className="px-4 py-3">Share</th>
            <th className="px-4 py-3">Reads</th>
            <th className="px-4 py-3">Purchases</th>
            <th className="px-4 py-3">Revenue</th>
            <th className="px-4 py-3">Wallet</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {data.artists.map((artist) => (
            <tr key={`${artist.groupId}-${artist.id}`}>
              <td className="px-4 py-3">
                <p className="font-black text-white">{artist.penName}</p>
                <p className="text-xs text-white/40">{artist.email}</p>
              </td>
              <td className="px-4 py-3 text-white/60">{artist.groupName}</td>
              <td className="px-4 py-3 text-white/60">{(artist.shareBps / 100).toFixed(2)}%</td>
              <td className="px-4 py-3 text-white/60">{artist.reads.toLocaleString()}</td>
              <td className="px-4 py-3 text-white/60">{artist.purchases.toLocaleString()}</td>
              <td className="px-4 py-3 text-green-300">${Number(artist.revenueUsd).toLocaleString()}</td>
              <td className="px-4 py-3 text-xs text-white/40">{artist.walletAddress ?? "Missing"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SettlementsTab({
  data,
  isMutating,
  onApprove,
  onReject,
}: {
  data: AgencyWorkbenchResponse | null;
  isMutating: string | null;
  onApprove: (settlementId: string) => void;
  onReject: (settlementId: string) => void;
}) {
  const pending = data?.settlements.pendingQueue ?? [];
  const recent = data?.settlements.recent ?? [];

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
        <h2 className="text-lg font-black text-white">Approval queue</h2>
        <div className="mt-4 space-y-3">
          {pending.length ? (
            pending.map((settlement) => (
              <SettlementRow
                key={settlement.id}
                settlement={settlement}
                isMutating={isMutating === settlement.id}
                onApprove={onApprove}
                onReject={onReject}
                actionable
              />
            ))
          ) : (
            <EmptyState label="No settlements are waiting for approval." />
          )}
        </div>
      </section>

      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
        <h2 className="text-lg font-black text-white">Recent settlements</h2>
        <div className="mt-4 space-y-3">
          {recent.length ? (
            recent.map((settlement) => (
              <SettlementRow
                key={settlement.id}
                settlement={settlement}
                isMutating={false}
                onApprove={onApprove}
                onReject={onReject}
              />
            ))
          ) : (
            <EmptyState label="No settlement records found." />
          )}
        </div>
      </section>
    </div>
  );
}

function SettlementRow({
  settlement,
  isMutating,
  onApprove,
  onReject,
  actionable = false,
}: {
  settlement: AgencyWorkbenchSettlement;
  isMutating: boolean;
  onApprove: (settlementId: string) => void;
  onReject: (settlementId: string) => void;
  actionable?: boolean;
}) {
  return (
    <div className="rounded-md border border-white/10 bg-background/70 p-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-sm font-black text-white">{settlement.agencyName}</p>
          <p className="mt-1 text-xs text-white/40">
            {formatDate(settlement.periodStart)} - {formatDate(settlement.periodEnd)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Badge label={settlement.status} />
            <Badge label={`Revenue $${Number(settlement.totalRevenue).toLocaleString()}`} />
            <Badge label={`Agency $${Number(settlement.agencyPayout).toLocaleString()}`} />
            <Badge label={`Artists $${Number(settlement.artistPayout).toLocaleString()}`} />
          </div>
          {(settlement.rejectionReason || settlement.failureReason || settlement.solanaTxSig) && (
            <p className="mt-3 text-xs text-white/45">
              {settlement.rejectionReason ?? settlement.failureReason ?? settlement.solanaTxSig}
            </p>
          )}
        </div>
        {actionable && (
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => onApprove(settlement.id)}
              disabled={isMutating}
              className="inline-flex items-center gap-2 rounded-md bg-green-500 px-3 py-2 text-sm font-black text-white disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve
            </button>
            <button
              type="button"
              onClick={() => onReject(settlement.id)}
              disabled={isMutating}
              className="inline-flex items-center gap-2 rounded-md border border-red-300/30 bg-red-400/10 px-3 py-2 text-sm font-black text-red-100 disabled:opacity-50"
            >
              <XCircle className="h-4 w-4" />
              Reject
            </button>
          </div>
        )}
      </div>
      <div className="mt-4 grid gap-2 md:grid-cols-2 lg:grid-cols-3">
        {settlement.payouts.map((payout) => (
          <div key={payout.id} className="rounded-md border border-white/5 bg-white/[0.03] p-3">
            <p className="text-xs font-bold text-white/50">{payout.recipientType}</p>
            <p className="mt-1 text-sm font-black text-white">
              ${Number(payout.amountUsd).toLocaleString()} / {payout.status}
            </p>
            <p className="mt-1 truncate text-xs text-white/35">{payout.walletAddress}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function LoadingShell() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <GlobalNavigationBar />
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        <LoadingGrid />
      </section>
    </main>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone: string;
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/35">{label}</p>
      <p className={`mt-2 text-2xl font-black ${tone}`}>{value}</p>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-white/5 bg-white/[0.03] p-3">
      <p className="text-xs text-white/40">{label}</p>
      <p className="mt-1 text-sm font-black text-white">{value}</p>
    </div>
  );
}

function Badge({ label }: { label: string }) {
  return (
    <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 font-bold text-white/55">
      {label}
    </span>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-6 text-sm text-white/45">
      {label}
    </div>
  );
}

function LoadingGrid() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="h-36 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]"
        />
      ))}
    </div>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(new Date(value));
}

function isTabKey(value: string | null): value is TabKey {
  return value === "groups" || value === "artists" || value === "settlements";
}
