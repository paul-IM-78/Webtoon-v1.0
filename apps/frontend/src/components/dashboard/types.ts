import type React from "react";
import type { AuthSession } from "@/lib/auth";

export interface DashboardMetric {
  label: string;
  value: string;
  tone: string;
}

export interface DashboardAction {
  label: string;
  description: string;
  href: string;
  icon: React.ElementType;
}

export interface RoleDashboardProps {
  nickname: string;
  roleLabel: string;
  session: AuthSession;
}

export interface DashboardShellProps extends RoleDashboardProps {
  eyebrow: string;
  title: string;
  description: string;
  icon: React.ElementType;
  metrics: DashboardMetric[];
  actions: DashboardAction[];
  notice?: string;
  sourceBadge?: {
    label: string;
    tone: "live" | "dev" | "error";
  };
  children?: React.ReactNode;
}
