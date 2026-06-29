// ─── Development Fallback Data for K-TOON Platform ───
// API 서버 또는 seed 데이터가 준비되지 않은 개발 환경에서만 사용하는 fallback 데이터입니다.

export interface Webtoon {
  id: string;
  slug: string;
  title: string;
  author: string;
  genre: string;
  genres: string[];
  thumbnail: string;
  coverImageUrl: string | null;
  shortDescription: string | null;
  bannerImageUrl: string | null;
  ageRating: string | null;
  updateDay: "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN" | "IRREGULAR" | null;
  viewCount: string;
  likeCount: number;
  favoriteCount: number;
  ratingAverage: number;
  ratingCount: number;
  isFeatured: boolean;
  isWaitFree: boolean;
  status?: string;
  seoTitle: string | null;
  seoDescription: string | null;
  rating: number;
  views: string;
  rank?: number;
  score?: string;
  scoreLabel?: string;
  isNew?: boolean;
  isFree?: boolean;
  ktnReward?: number;
  ktnDiscount?: number;
}

type WebtoonSeed = Omit<
  Webtoon,
  | "slug"
  | "genres"
  | "coverImageUrl"
  | "shortDescription"
  | "bannerImageUrl"
  | "ageRating"
  | "updateDay"
  | "viewCount"
  | "likeCount"
  | "favoriteCount"
  | "ratingAverage"
  | "ratingCount"
  | "isFeatured"
  | "isWaitFree"
  | "seoTitle"
  | "seoDescription"
> &
  Partial<Webtoon>;

function fallbackSlug(title: string, id: string) {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return base || `fallback-${id}`;
}

function fallbackViewCount(views: string) {
  const value = Number.parseFloat(views);
  if (!Number.isFinite(value)) return "0";
  if (views.endsWith("B")) return String(Math.round(value * 1_000_000_000));
  if (views.endsWith("M")) return String(Math.round(value * 1_000_000));
  if (views.endsWith("K")) return String(Math.round(value * 1_000));
  return String(Math.round(value));
}

function withPlatformMeta(item: WebtoonSeed, index: number): Webtoon {
  const updateDays: Webtoon["updateDay"][] = [
    "MON",
    "TUE",
    "WED",
    "THU",
    "FRI",
    "SAT",
    "SUN",
    "IRREGULAR",
  ];

  return {
    ...item,
    slug: item.slug ?? fallbackSlug(item.title, item.id),
    genres: item.genres ?? [item.genre],
    coverImageUrl: item.coverImageUrl ?? item.thumbnail,
    shortDescription:
      item.shortDescription ?? `${item.title} by ${item.author}`,
    bannerImageUrl: item.bannerImageUrl ?? item.thumbnail,
    ageRating: item.ageRating ?? "12+",
    updateDay: item.updateDay ?? updateDays[index % updateDays.length],
    viewCount: item.viewCount ?? fallbackViewCount(item.views),
    likeCount: item.likeCount ?? 10_000 + index * 1_250,
    favoriteCount: item.favoriteCount ?? 2_000 + index * 350,
    ratingAverage: item.ratingAverage ?? item.rating,
    ratingCount: item.ratingCount ?? 1_000 + index * 120,
    isFeatured: item.isFeatured ?? index < 3,
    isWaitFree: item.isWaitFree ?? index % 3 === 0,
    status: item.status ?? (index % 5 === 0 ? "COMPLETED" : "ONGOING"),
    seoTitle: item.seoTitle ?? item.title,
    seoDescription: item.seoDescription ?? item.shortDescription ?? null,
  };
}

export const DEV_FALLBACK_FEATURED_WEBTOONS: Webtoon[] = [
  {
    id: "1",
    title: "혼자만 레벨업",
    author: "추공 / DUBU",
    genre: "액션 판타지",
    thumbnail: "https://picsum.photos/seed/webtoon1/1200/600",
    rating: 9.8,
    views: "4.2B",
  },
  {
    id: "2",
    title: "나 혼자 기사로 회귀",
    author: "일사 / 바질",
    genre: "판타지 회귀",
    thumbnail: "https://picsum.photos/seed/webtoon2/1200/600",
    rating: 9.5,
    views: "1.8B",
  },
  {
    id: "3",
    title: "갓 오브 하이스쿨",
    author: "박용제",
    genre: "액션 무협",
    thumbnail: "https://picsum.photos/seed/webtoon3/1200/600",
    rating: 9.3,
    views: "3.1B",
  },
].map(withPlatformMeta);

export const DEV_FALLBACK_RANKING_WEBTOONS: Webtoon[] = [
  {
    id: "r1",
    title: "전지적 독자 시점",
    author: "싱숑 / 슬리피C",
    genre: "판타지",
    thumbnail: "https://picsum.photos/seed/rank1/300/400",
    rating: 9.9,
    views: "5.1B",
    isNew: true,
  },
  {
    id: "r2",
    title: "외모지상주의",
    author: "박태준",
    genre: "드라마",
    thumbnail: "https://picsum.photos/seed/rank2/300/400",
    rating: 9.7,
    views: "4.8B",
  },
  {
    id: "r3",
    title: "여신강림",
    author: "야옹이",
    genre: "로맨스",
    thumbnail: "https://picsum.photos/seed/rank3/300/400",
    rating: 9.6,
    views: "3.9B",
  },
  {
    id: "r4",
    title: "스위트홈",
    author: "김칸비 / 황영찬",
    genre: "스릴러",
    thumbnail: "https://picsum.photos/seed/rank4/300/400",
    rating: 9.5,
    views: "3.2B",
  },
  {
    id: "r5",
    title: "바른연애 길잡이",
    author: "남수",
    genre: "로맨스",
    thumbnail: "https://picsum.photos/seed/rank5/300/400",
    rating: 9.4,
    views: "2.8B",
  },
  {
    id: "r6",
    title: "나노 머신",
    author: "한중월야",
    genre: "무협 판타지",
    thumbnail: "https://picsum.photos/seed/rank6/300/400",
    rating: 9.3,
    views: "2.5B",
  },
  {
    id: "r7",
    title: "싸움독학",
    author: "박태준 프로덕션",
    genre: "액션",
    thumbnail: "https://picsum.photos/seed/rank7/300/400",
    rating: 9.2,
    views: "2.1B",
  },
  {
    id: "r8",
    title: "화산귀환",
    author: "비가",
    genre: "무협",
    thumbnail: "https://picsum.photos/seed/rank8/300/400",
    rating: 9.1,
    views: "1.9B",
  },
  {
    id: "r9",
    title: "재혼 황후",
    author: "알파타르트",
    genre: "로맨스 판타지",
    thumbnail: "https://picsum.photos/seed/rank9/300/400",
    rating: 9.0,
    views: "1.7B",
  },
  {
    id: "r10",
    title: "입학용병",
    author: "YC",
    genre: "액션",
    thumbnail: "https://picsum.photos/seed/rank10/300/400",
    rating: 8.9,
    views: "1.5B",
  },
].map(withPlatformMeta);

export const DEV_FALLBACK_CURATION_FANTASY: Webtoon[] = [
  {
    id: "c1",
    title: "템빨",
    author: "박상준 / 홍영식",
    genre: "판타지",
    thumbnail: "https://picsum.photos/seed/cur1/300/400",
    rating: 9.2,
    views: "890M",
  },
  {
    id: "c2",
    title: "나 혼자 만렙 뉴비",
    author: "성현",
    genre: "게임 판타지",
    thumbnail: "https://picsum.photos/seed/cur2/300/400",
    rating: 9.0,
    views: "720M",
  },
  {
    id: "c3",
    title: "영웅의 죽음 이후",
    author: "트와일라잇",
    genre: "다크 판타지",
    thumbnail: "https://picsum.photos/seed/cur3/300/400",
    rating: 8.9,
    views: "650M",
  },
  {
    id: "c4",
    title: "윈드 브레이커",
    author: "조용석",
    genre: "스포츠 액션",
    thumbnail: "https://picsum.photos/seed/cur4/300/400",
    rating: 9.1,
    views: "1.2B",
  },
  {
    id: "c5",
    title: "대학원 탈출기",
    author: "이종범",
    genre: "코미디",
    thumbnail: "https://picsum.photos/seed/cur5/300/400",
    rating: 8.8,
    views: "400M",
  },
  {
    id: "c6",
    title: "약한영웅",
    author: "서패스 / 김진석",
    genre: "액션 드라마",
    thumbnail: "https://picsum.photos/seed/cur6/300/400",
    rating: 9.3,
    views: "1.5B",
  },
  {
    id: "c7",
    title: "마도조사회귀",
    author: "현재",
    genre: "무협 판타지",
    thumbnail: "https://picsum.photos/seed/cur7/300/400",
    rating: 8.7,
    views: "350M",
  },
  {
    id: "c8",
    title: "끝이 아닌 시작",
    author: "서스",
    genre: "판타지 로맨스",
    thumbnail: "https://picsum.photos/seed/cur8/300/400",
    rating: 8.6,
    views: "280M",
  },
].map(withPlatformMeta);

export const DEV_FALLBACK_KTN_REWARD_WEBTOONS: Webtoon[] = [
  {
    id: "k1",
    title: "블록체인 히어로",
    author: "크립토팀",
    genre: "SF 판타지",
    thumbnail: "https://picsum.photos/seed/ktn1/300/400",
    rating: 8.5,
    views: "120M",
    ktnReward: 5,
  },
  {
    id: "k2",
    title: "메타버스 해커",
    author: "웹3코믹스",
    genre: "사이버펑크",
    thumbnail: "https://picsum.photos/seed/ktn2/300/400",
    rating: 8.7,
    views: "95M",
    ktnReward: 3,
  },
  {
    id: "k3",
    title: "AI 연대기",
    author: "디지털 드림",
    genre: "SF",
    thumbnail: "https://picsum.photos/seed/ktn3/300/400",
    rating: 8.4,
    views: "80M",
    ktnReward: 8,
  },
  {
    id: "k4",
    title: "솔라나 런너",
    author: "넥스트젠",
    genre: "액션 SF",
    thumbnail: "https://picsum.photos/seed/ktn4/300/400",
    rating: 8.8,
    views: "150M",
    ktnReward: 10,
  },
].map(withPlatformMeta);

export const DEV_FALLBACK_KTN_DISCOUNT_WEBTOONS: Webtoon[] = [
  {
    id: "d1",
    title: "전지적 독자 시점",
    author: "싱숑",
    genre: "판타지",
    thumbnail: "https://picsum.photos/seed/disc1/300/400",
    rating: 9.9,
    views: "5.1B",
    ktnDiscount: 50,
  },
  {
    id: "d2",
    title: "화산귀환",
    author: "비가",
    genre: "무협",
    thumbnail: "https://picsum.photos/seed/disc2/300/400",
    rating: 9.1,
    views: "1.9B",
    ktnDiscount: 30,
  },
  {
    id: "d3",
    title: "나노 머신",
    author: "한중월야",
    genre: "판타지",
    thumbnail: "https://picsum.photos/seed/disc3/300/400",
    rating: 9.3,
    views: "2.5B",
    ktnDiscount: 40,
  },
  {
    id: "d4",
    title: "재혼 황후",
    author: "알파타르트",
    genre: "로맨스",
    thumbnail: "https://picsum.photos/seed/disc4/300/400",
    rating: 9.0,
    views: "1.7B",
    ktnDiscount: 25,
  },
].map(withPlatformMeta);

export const LANGUAGES = [
  { code: "ko", label: "한국어", flag: "KR" },
  { code: "en", label: "English", flag: "US" },
  { code: "pt", label: "Português", flag: "BR" },
  { code: "ja", label: "日本語", flag: "JP" },
] as const;

