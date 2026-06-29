import Link from "next/link";
import { Lock, Wallet } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";

export function UnauthenticatedDashboard() {
  const { t } = useI18n();

  return (
    <section className="rounded-lg border border-white/10 bg-white/[0.04] p-8 text-center">
      <Lock className="mx-auto mb-4 h-12 w-12 text-white/35" />
      <h1 className="text-2xl font-black text-white">
        {t("dashboard.auth.title")}
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-white/55">
        {t("dashboard.auth.body")}
      </p>
      <Link
        href="/wallet"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary/90"
      >
        <Wallet className="h-4 w-4" />
        {t("dashboard.auth.cta")}
      </Link>
    </section>
  );
}
