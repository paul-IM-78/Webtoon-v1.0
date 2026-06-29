import type { Metadata } from "next";
import DailyWebtoonExplorer from "@/components/DailyWebtoonExplorer";
import {
  fetchDailyCounts,
  fetchDailyWebtoons,
  getSeoulDailyDay,
} from "@/lib/dailyWebtoons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "요일별 웹툰 | K-TOON",
  description: "K-TOON의 요일별 연재 웹툰을 확인하세요.",
};

export default async function DailyWebtoonsPage() {
  const selectedDay = getSeoulDailyDay();
  const [dailyResult, counts] = await Promise.all([
    fetchDailyWebtoons(selectedDay.updateDay),
    fetchDailyCounts(),
  ]);

  return (
    <DailyWebtoonExplorer
      selectedDay={selectedDay}
      webtoons={dailyResult.items}
      totalCount={dailyResult.totalCount}
      counts={{
        ...counts,
        [selectedDay.updateDay]: dailyResult.totalCount,
      }}
      isFallback={dailyResult.isFallback}
      isRootPage
    />
  );
}
