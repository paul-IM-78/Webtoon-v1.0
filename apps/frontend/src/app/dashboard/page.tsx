"use client";

import React, { useMemo } from "react";
import GlobalNavigationBar from "@/components/GlobalNavigationBar";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import { UnauthenticatedDashboard } from "@/components/dashboard/UnauthenticatedDashboard";
import { useAuthSession } from "@/hooks/useAuthSession";
import { normalizeAuthRole } from "@/lib/auth";

export default function DashboardPage() {
  const { session, isReady } = useAuthSession();
  const role = useMemo(() => normalizeAuthRole(session?.user.role), [session]);

  return (
    <main className="min-h-screen bg-background pb-16">
      <GlobalNavigationBar
        isLoggedIn={Boolean(session)}
        ktnBalance={Number(session?.user.ktnBalance ?? 0)}
      />

      <div className="mx-auto max-w-6xl px-4 pt-24 sm:px-6 lg:px-8">
        {!isReady ? (
          <div className="h-72 rounded-lg border border-white/10 bg-white/[0.04]" />
        ) : !session ? (
          <UnauthenticatedDashboard />
        ) : (
          <RoleDashboard role={role} session={session} />
        )}
      </div>
    </main>
  );
}
