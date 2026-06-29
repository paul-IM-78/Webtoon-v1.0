type DashboardSource = "api" | "dev-fallback" | "error" | undefined;

export function dashboardSourceBadge(
  source: DashboardSource,
  t: (key: string) => string,
) {
  if (source === "api") {
    return { label: t("dashboard.source.api"), tone: "live" as const };
  }

  if (source === "dev-fallback") {
    return { label: t("dashboard.source.devFallback"), tone: "dev" as const };
  }

  if (source === "error") {
    return { label: t("dashboard.source.error"), tone: "error" as const };
  }

  return { label: t("dashboard.source.loading"), tone: "dev" as const };
}
