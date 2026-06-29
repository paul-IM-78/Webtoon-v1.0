import type { Metadata } from "next";
import { Suspense } from "react";
import WebtoonDiscoveryPage from "@/components/WebtoonDiscoveryPage";

export const metadata: Metadata = {
  title: "작품 탐색 | K-TOON",
  description:
    "장르, 요일, 상태, 무료 회차 조건으로 K-TOON 웹툰을 찾아보세요.",
};

export const dynamic = "force-dynamic";

export default function WebtoonsPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-background px-4 py-24 text-muted">
          Loading webtoons...
        </main>
      }
    >
      <WebtoonDiscoveryPage />
    </Suspense>
  );
}
