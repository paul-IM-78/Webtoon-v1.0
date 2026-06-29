// ─── 작품 상세 페이지용 Development Fallback Data ───
// API 서버 또는 seed 데이터가 준비되지 않은 개발 환경에서만 사용하는 fallback 데이터입니다.

export interface WebtoonDetail {
  id: string;
  slug: string;
  title: string;
  author: string;
  studio: string;
  genre: string[];
  rating: number;
  ratingAverage: number;
  ratingCount: number;
  totalViews: string;
  viewCount: string;
  totalLikes: string;
  likeCount: number;
  subscribers: string;
  favoriteCount: number;
  synopsis: string;
  shortDescription: string | null;
  poster: string;
  coverImageUrl: string | null;
  banner: string;
  bannerImageUrl: string | null;
  ageRating: string | null;
  updateDay: "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN" | "IRREGULAR" | null;
  status: string;
  statusCode?: string;
  schedule: string;
  isFeatured: boolean;
  isWaitFree: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  isFavorite?: boolean;
  lastReadEpisodeId?: string | null;
  firstEpisodeId?: string | null;
  latestEpisodeId?: string | null;
}

export interface EpisodeItem {
  id: string;
  number: number;
  episodeNumber?: number;
  title: string;
  thumbnail: string;
  date: string;
  publishedAt?: string | null;
  createdAt?: string | null;
  accessType?: "FREE" | "PAID";
  isFree: boolean;
  priceKtn: number;
  priceFiat?: number | null;
  purchased?: boolean;
  isPurchased?: boolean;
  isRead?: boolean;
  isNew?: boolean;
  scrollY?: number;
  progressRatio?: number;
  lastReadAt?: string;
  completed?: boolean;
  likes: number;
}

export const DEV_FALLBACK_WEBTOON_DETAIL: WebtoonDetail = {
  id: "1",
  slug: "solo-leveling",
  title: "혼자만 레벨업",
  author: "추공 / DUBU",
  studio: "유리상자 스튜디오",
  genre: ["액션", "판타지", "이세계"],
  rating: 9.8,
  ratingAverage: 9.8,
  ratingCount: 128000,
  totalViews: "4.2B",
  viewCount: "4200000000",
  totalLikes: "12.8M",
  likeCount: 12800000,
  subscribers: "890K",
  favoriteCount: 890000,
  synopsis:
    "세상에서 가장 약한 E급 헌터, 성진우. 그에게 어느 날 이중 던전의 앞에서 신비한 시스템 창이 떠오른다. 그것은 그만을 위한 레벨업 퀘스트의 시작이었다. 모두가 잠든 사이, 혼자만의 레벨업이 시작된다.",
  shortDescription: "가장 약한 헌터가 시스템과 함께 성장하는 액션 판타지.",
  poster: "https://picsum.photos/seed/poster1/400/560",
  coverImageUrl: "https://picsum.photos/seed/poster1/400/560",
  banner: "https://picsum.photos/seed/banner1/1400/600",
  bannerImageUrl: "https://picsum.photos/seed/banner1/1400/600",
  ageRating: "15+",
  updateDay: "WED",
  status: "연재중",
  statusCode: "ONGOING",
  schedule: "매주 수요일",
  isFeatured: true,
  isWaitFree: true,
  seoTitle: "혼자만 레벨업",
  seoDescription: "K-TOON 개발 fallback 웹툰 상세 데이터",
  isFavorite: false,
  lastReadEpisodeId: null,
  firstEpisodeId: "ep-1",
  latestEpisodeId: "ep-20",
};

export const DEV_FALLBACK_EPISODES: EpisodeItem[] = Array.from({ length: 20 }, (_, i) => {
  const num = 20 - i;
  const isFree = num <= 5;
  return {
    id: `ep-${num}`,
    number: num,
    title: `제 ${num}화 - ${
      [
        "각성의 시작",  "새로운 힘",      "지하 던전",     "숨겨진 보스",
        "폭풍 전야",    "최강의 그림자",  "어둠의 군주",   "동맹의 균열",
        "시련의 탑",    "마지막 관문",    "빛과 그림자",   "운명의 교차",
        "폭주하는 힘",  "결전의 서막",    "깨어나는 자들", "신의 시험",
        "불꽃의 의지",  "차원의 문",      "절대자의 등장", "끝없는 전쟁",
      ][num - 1]
    }`,
    thumbnail: `https://picsum.photos/seed/ep${num}/120/80`,
    date: `2026.03.${String(num).padStart(2, "0")}`,
    publishedAt: `2026-03-${String(num).padStart(2, "0")}T00:00:00.000Z`,
    createdAt: `2026-03-${String(num).padStart(2, "0")}T00:00:00.000Z`,
    accessType: isFree ? "FREE" : "PAID",
    isFree,
    priceKtn: isFree ? 0 : 3.0,
    priceFiat: isFree ? null : 1.99,
    purchased: num === 6 || num === 7,
    isRead: num <= 3,
    isNew: num >= 19,
    likes: Math.floor(Math.random() * 50000) + 1000,
  };
});
