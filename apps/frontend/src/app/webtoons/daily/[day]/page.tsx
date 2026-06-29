import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DailyWebtoonExplorer from "@/components/DailyWebtoonExplorer";
import {
  dailyDays,
  fetchDailyCounts,
  fetchDailyWebtoons,
  getDailyDayBySlug,
} from "@/lib/dailyWebtoons";

interface DailyDayPageProps {
  params: Promise<{
    day: string;
  }>;
}

const koreanDayLabel: Record<string, string> = {
  mon: "월요일",
  tue: "화요일",
  wed: "수요일",
  thu: "목요일",
  fri: "금요일",
  sat: "토요일",
  sun: "일요일",
};

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return dailyDays.map((day) => ({ day: day.slug }));
}

export async function generateMetadata({
  params,
}: DailyDayPageProps): Promise<Metadata> {
  const { day } = await params;
  const selectedDay = getDailyDayBySlug(day);

  if (!selectedDay) {
    return {
      title: "요일별 웹툰 | K-TOON",
      description: "K-TOON의 요일별 연재 웹툰을 확인하세요.",
    };
  }

  const label = koreanDayLabel[selectedDay.slug];
  return {
    title: `${label} 웹툰 | K-TOON`,
    description: `${label}에 업데이트되는 K-TOON 연재 웹툰을 확인하세요.`,
  };
}

export default async function DailyWebtoonsByDayPage({
  params,
}: DailyDayPageProps) {
  const { day } = await params;
  const selectedDay = getDailyDayBySlug(day);

  if (!selectedDay) notFound();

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
    />
  );
}
