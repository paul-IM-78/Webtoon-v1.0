import Link from "next/link";
import { ChevronRight, Sparkles, UserCircle } from "lucide-react";
import type { DashboardShellProps } from "./types";

export function DashboardShell({
  eyebrow,
  title,
  description,
  icon: HeroIcon,
  metrics,
  actions,
  nickname,
  roleLabel,
  notice,
  sourceBadge,
  children,
}: DashboardShellProps) {
  const sourceToneClass =
    sourceBadge?.tone === "live"
      ? "border-green-400/25 bg-green-400/10 text-green-300"
      : sourceBadge?.tone === "dev"
        ? "border-yellow-400/25 bg-yellow-400/10 text-yellow-200"
        : "border-red-400/25 bg-red-400/10 text-red-200";

  return (
    <>
      <section className="mb-8 border-b border-white/10 pb-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                {eyebrow}
              </div>
              {sourceBadge && (
                <div
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] ${sourceToneClass}`}
                >
                  {sourceBadge.label}
                </div>
              )}
            </div>
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                <HeroIcon className="h-7 w-7 text-primary" />
              </div>
              <div>
                <h1 className="text-3xl font-black text-white">{title}</h1>
                <p className="mt-2 max-w-2xl text-sm text-white/55">
                  {description}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3">
            <UserCircle className="h-5 w-5 text-white/45" />
            <div>
              <p className="text-sm font-bold text-white">{nickname}</p>
              <p className="text-xs text-white/45">{roleLabel}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg border border-white/10 bg-white/[0.04] p-5"
          >
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/35">
              {metric.label}
            </p>
            <p className={`mt-3 text-2xl font-black ${metric.tone}`}>
              {metric.value}
            </p>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {actions.map((action) => {
          const ActionIcon = action.icon;
          return (
            <Link
              key={action.label}
              href={action.href}
              className="group flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] p-5 transition hover:border-primary/40 hover:bg-white/[0.07]"
            >
              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-primary">
                  <ActionIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    {action.label}
                  </h2>
                  <p className="mt-1 text-sm text-white/45">
                    {action.description}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-white/25 transition group-hover:text-primary" />
            </Link>
          );
        })}
      </section>

      {notice && (
        <div className="mt-6 rounded-lg border border-warning/20 bg-warning/10 px-4 py-3 text-sm text-warning">
          {notice}
        </div>
      )}

      {children && <div className="mt-8">{children}</div>}
    </>
  );
}
