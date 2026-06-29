import {
  EpisodeAccessType,
  Language,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  Role,
  SeriesStatus,
  SettlementRecipientType,
  SettlementStatus,
  UpdateDay,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const connectionString =
  process.env.DATABASE_URL ??
  'postgresql://txadmin:txadmin_secret@localhost:5432/web3_tx_manager?schema=public';
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const DEV_ACCOUNTS = [
  {
    email: 'dev-user-1@ktoon.com',
    nickname: 'CryptoReader_99',
    role: Role.USER,
    walletAddress: 'DevUserWallet11111111111111111111111111',
    ktnBalance: 12500,
  },
  {
    email: 'dev-artist-1@ktoon.com',
    nickname: 'StudioArtist_01',
    role: Role.ARTIST,
    walletAddress: 'DevArtistWallet11111111111111111111111',
    ktnBalance: 8300,
  },
  {
    email: 'dev-agency-admin-1@ktoon.com',
    nickname: 'AgencyManager_01',
    role: Role.AGENCY_ADMIN,
    walletAddress: 'DevAgencyAdminWallet111111111111111111',
    ktnBalance: 42000,
  },
  {
    email: 'dev-super-admin-1@ktoon.com',
    nickname: 'PlatformAdmin_01',
    role: Role.SUPER_ADMIN,
    walletAddress: 'DevSuperAdminWallet1111111111111111111',
    ktnBalance: 99000,
  },
] as const;

const GENRES = [
  'Fantasy',
  'Action',
  'Romance',
  'Drama',
  'Thriller',
  'Sports',
  'Game Fantasy',
] as const;

const SERIES_FIXTURES = [
  {
    title: 'Solo Knight Returns',
    author: 'Ilssa / Bazil',
    genre: 'Fantasy',
    thumbnail: 'https://picsum.photos/seed/ktoon-solo-knight/1200/600',
    shortDescription: 'A fallen knight returns to rewrite a doomed timeline.',
    updateDay: UpdateDay.MON,
    viewCount: 1_820_000_000n,
    likeCount: 248_000,
    favoriteCount: 86_000,
    ratingAverage: 9.5,
    ratingCount: 42_000,
    ageRating: '12+',
    isFeatured: true,
    isWaitFree: true,
  },
  {
    title: 'Omniscient Reader Viewpoint',
    author: 'Sing Shong',
    genre: 'Fantasy',
    thumbnail: 'https://picsum.photos/seed/ktoon-reader/300/400',
    shortDescription: 'A reader survives inside the story only he knows.',
    updateDay: UpdateDay.TUE,
    viewCount: 5_120_000_000n,
    likeCount: 612_000,
    favoriteCount: 201_000,
    ratingAverage: 9.9,
    ratingCount: 88_000,
    ageRating: '15+',
    isFeatured: true,
    isWaitFree: false,
  },
  {
    title: 'Lookism',
    author: 'Taejun Park',
    genre: 'Drama',
    thumbnail: 'https://picsum.photos/seed/ktoon-lookism/300/400',
    shortDescription: 'A sharp social drama about identity, violence, and image.',
    updateDay: UpdateDay.WED,
    viewCount: 4_840_000_000n,
    likeCount: 531_000,
    favoriteCount: 178_000,
    ratingAverage: 9.7,
    ratingCount: 73_000,
    ageRating: '15+',
    isFeatured: false,
    isWaitFree: true,
  },
  {
    title: 'Max Level Newbie',
    author: 'Sunghyun',
    genre: 'Game Fantasy',
    thumbnail: 'https://picsum.photos/seed/ktoon-newbie/300/400',
    shortDescription: 'A streamer becomes the one player who can clear the tower.',
    updateDay: UpdateDay.THU,
    viewCount: 720_000_000n,
    likeCount: 96_000,
    favoriteCount: 31_000,
    ratingAverage: 9.0,
    ratingCount: 18_000,
    ageRating: '12+',
    isFeatured: false,
    isWaitFree: true,
  },
  {
    title: 'Sweet Home',
    author: 'Kim Carnby / Hwang Youngchan',
    genre: 'Thriller',
    thumbnail: 'https://picsum.photos/seed/ktoon-sweet-home/300/400',
    shortDescription: 'A survival thriller where inner monsters become real.',
    updateDay: UpdateDay.FRI,
    viewCount: 3_230_000_000n,
    likeCount: 389_000,
    favoriteCount: 121_000,
    ratingAverage: 9.5,
    ratingCount: 56_000,
    ageRating: '18+',
    isFeatured: true,
    isWaitFree: false,
  },
  {
    title: 'Wind Breaker',
    author: 'Yongseok Jo',
    genre: 'Sports',
    thumbnail: 'https://picsum.photos/seed/ktoon-wind-breaker/300/400',
    shortDescription: 'Street cycling, rivalry, and found-family momentum.',
    updateDay: UpdateDay.SAT,
    viewCount: 1_240_000_000n,
    likeCount: 154_000,
    favoriteCount: 48_000,
    ratingAverage: 9.1,
    ratingCount: 24_000,
    ageRating: '12+',
    isFeatured: false,
    isWaitFree: false,
  },
] as const;

type DevUser = Awaited<ReturnType<typeof seedDevUsers>>[number];

async function seedDevUsers() {
  const users = [];

  for (const account of DEV_ACCOUNTS) {
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: {
        nickname: account.nickname,
        role: account.role,
        walletAddress: account.walletAddress,
        ktnBalance: account.ktnBalance,
        preferredLang: Language.KO,
      },
      create: {
        email: account.email,
        nickname: account.nickname,
        role: account.role,
        walletAddress: account.walletAddress,
        ktnBalance: account.ktnBalance,
        preferredLang: Language.KO,
      },
    });
    users.push(user);
  }

  return users;
}

async function seedGenres() {
  const genreRecords: Record<string, { id: string }> = {};

  for (const name of GENRES) {
    genreRecords[name] = await prisma.genre.upsert({
      where: { name },
      update: {},
      create: { name },
      select: { id: true },
    });
  }

  return genreRecords;
}

async function findOrCreateAgency() {
  return prisma.agency.upsert({
    where: { name: 'K-TOON Entertainment' },
    update: {
      businessNumber: '123-45-67890',
      agencyShareBps: 3000,
      walletAddress: 'DevAgencyTreasuryWallet111111111111111',
      ktnBalance: 250000,
    },
    create: {
      name: 'K-TOON Entertainment',
      businessNumber: '123-45-67890',
      agencyShareBps: 3000,
      walletAddress: 'DevAgencyTreasuryWallet111111111111111',
      ktnBalance: 250000,
    },
  });
}

async function findOrCreateArtistGroup(agencyId: string) {
  const existing = await prisma.artistGroup.findFirst({
    where: { name: 'K-TOON Originals' },
  });

  if (existing) {
    return prisma.artistGroup.update({
      where: { id: existing.id },
      data: { agencyId },
    });
  }

  return prisma.artistGroup.create({
    data: {
      name: 'K-TOON Originals',
      agencyId,
    },
  });
}

async function assignAgencyAdmin(userId: string, agencyId: string) {
  await prisma.agencyAdmin.upsert({
    where: {
      userId_agencyId: {
        userId,
        agencyId,
      },
    },
    update: {},
    create: {
      userId,
      agencyId,
    },
  });
}

async function seedArtistProfile(artist: DevUser, artistGroupId: string) {
  const profile = await prisma.artistProfile.upsert({
    where: { userId: artist.id },
    update: {
      penName: 'Studio Artist',
      bio: 'Development artist account for dashboard testing.',
      groups: { connect: { id: artistGroupId } },
    },
    create: {
      userId: artist.id,
      penName: 'Studio Artist',
      bio: 'Development artist account for dashboard testing.',
      groups: { connect: { id: artistGroupId } },
    },
  });

  await prisma.groupShareRule.upsert({
    where: {
      groupId_artistProfileId: {
        groupId: artistGroupId,
        artistProfileId: profile.id,
      },
    },
    update: { shareBps: 7000 },
    create: {
      groupId: artistGroupId,
      artistProfileId: profile.id,
      shareBps: 7000,
    },
  });

  return profile;
}

function toSlug(value: string) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function uniqueSlug(title: string, used: Set<string>) {
  const base = toSlug(title) || 'series';
  let slug = base;
  let suffix = 2;

  while (used.has(slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }

  used.add(slug);
  return slug;
}

async function seedSeries(
  artistGroupId: string,
  genreRecords: Record<string, { id: string }>,
) {
  const seededSeries = [];
  const usedSlugs = new Set<string>();

  for (const data of SERIES_FIXTURES) {
    const slug = uniqueSlug(data.title, usedSlugs);
    const description = `${data.author}. ${data.shortDescription}`;
    const seoDescription = data.shortDescription;

    const existing = await prisma.series.findFirst({
      where: { title: data.title },
    });

    const series = existing
      ? await prisma.series.update({
          where: { id: existing.id },
          data: {
            slug,
            description,
            shortDescription: data.shortDescription,
            coverImageUrl: data.thumbnail,
            bannerImageUrl: data.thumbnail,
            ageRating: data.ageRating,
            updateDay: data.updateDay,
            viewCount: data.viewCount,
            likeCount: data.likeCount,
            favoriteCount: data.favoriteCount,
            ratingAverage: data.ratingAverage,
            ratingCount: data.ratingCount,
            isFeatured: data.isFeatured,
            isWaitFree: data.isWaitFree,
            seoTitle: data.title,
            seoDescription,
            status: SeriesStatus.ONGOING,
            originalLang: Language.KO,
            artistGroupId,
            genres: { set: [{ id: genreRecords[data.genre].id }] },
          },
        })
      : await prisma.series.create({
          data: {
            slug,
            title: data.title,
            description,
            shortDescription: data.shortDescription,
            coverImageUrl: data.thumbnail,
            bannerImageUrl: data.thumbnail,
            ageRating: data.ageRating,
            updateDay: data.updateDay,
            viewCount: data.viewCount,
            likeCount: data.likeCount,
            favoriteCount: data.favoriteCount,
            ratingAverage: data.ratingAverage,
            ratingCount: data.ratingCount,
            isFeatured: data.isFeatured,
            isWaitFree: data.isWaitFree,
            seoTitle: data.title,
            seoDescription,
            status: SeriesStatus.ONGOING,
            originalLang: Language.KO,
            artistGroupId,
            genres: { connect: [{ id: genreRecords[data.genre].id }] },
          },
        });

    for (let episodeNumber = 1; episodeNumber <= 5; episodeNumber += 1) {
      const episode = await prisma.episode.upsert({
        where: {
          seriesId_episodeNumber: {
            seriesId: series.id,
            episodeNumber,
          },
        },
        update: {
          title: `Episode ${episodeNumber}`,
          accessType:
            episodeNumber <= 3 ? EpisodeAccessType.FREE : EpisodeAccessType.PAID,
          priceKtn: episodeNumber <= 3 ? 0 : 3,
          imagePrefix: `https://picsum.photos/seed/${series.id}-${episodeNumber}`,
          publishedAt: new Date(),
        },
        create: {
          seriesId: series.id,
          episodeNumber,
          title: `Episode ${episodeNumber}`,
          accessType:
            episodeNumber <= 3 ? EpisodeAccessType.FREE : EpisodeAccessType.PAID,
          priceKtn: episodeNumber <= 3 ? 0 : 3,
          imagePrefix: `https://picsum.photos/seed/${series.id}-${episodeNumber}`,
          publishedAt: new Date(),
        },
      });

      for (let sortOrder = 1; sortOrder <= 8; sortOrder += 1) {
        await prisma.episodeImage.upsert({
          where: {
            episodeId_sortOrder: {
              episodeId: episode.id,
              sortOrder,
            },
          },
          update: {
            url: `https://picsum.photos/seed/${series.id}-${episodeNumber}-${sortOrder}/800/1200`,
            width: 800,
            height: 1200,
          },
          create: {
            episodeId: episode.id,
            sortOrder,
            url: `https://picsum.photos/seed/${series.id}-${episodeNumber}-${sortOrder}/800/1200`,
            width: 800,
            height: 1200,
          },
        });
      }
    }

    seededSeries.push(series);
  }

  return seededSeries;
}

async function seedUserActivity(user: DevUser, series: Awaited<ReturnType<typeof seedSeries>>) {
  const firstSeries = series[0];
  const secondSeries = series[1];
  const firstEpisode = await prisma.episode.findFirstOrThrow({
    where: { seriesId: firstSeries.id, episodeNumber: 1 },
  });
  const paidEpisode = await prisma.episode.findFirstOrThrow({
    where: { seriesId: secondSeries.id, episodeNumber: 4 },
  });

  await prisma.favorite.upsert({
    where: {
      userId_seriesId: {
        userId: user.id,
        seriesId: firstSeries.id,
      },
    },
    update: {},
    create: {
      userId: user.id,
      seriesId: firstSeries.id,
    },
  });

  await prisma.readHistory.upsert({
    where: {
      userId_episodeId: {
        userId: user.id,
        episodeId: firstEpisode.id,
      },
    },
    update: {
      scrollPosition: 74,
      readAt: new Date(),
    },
    create: {
      userId: user.id,
      episodeId: firstEpisode.id,
      scrollPosition: 74,
    },
  });

  const existingPayment = await prisma.payment.findFirst({
    where: {
      userId: user.id,
      episodeId: paidEpisode.id,
      method: PaymentMethod.KTN,
    },
  });

  if (!existingPayment) {
    await prisma.payment.create({
      data: {
        userId: user.id,
        episodeId: paidEpisode.id,
        method: PaymentMethod.KTN,
        status: PaymentStatus.COMPLETED,
        amount: 3,
        ktnExchangeRate: 0.12,
        solanaTxSig: 'dev-paid-episode-signature',
      },
    });
  }
}

async function seedExchangeRate() {
  const existing = await prisma.ktnExchangeRate.findFirst({
    where: { source: 'seed' },
    orderBy: { capturedAt: 'desc' },
  });

  if (existing) {
    await prisma.ktnExchangeRate.update({
      where: { id: existing.id },
      data: {
        rateUsd: 0.12,
        rateBrl: 0.62,
        rateJpy: 18.5,
        rateKrw: 165,
      },
    });
    return;
  }

  await prisma.ktnExchangeRate.create({
    data: {
      rateUsd: 0.12,
      rateBrl: 0.62,
      rateJpy: 18.5,
      rateKrw: 165,
      source: 'seed',
    },
  });
}

async function seedSettlements(
  agencyId: string,
  artistProfileId: string,
  agencyWalletAddress: string,
  artistWalletAddress: string,
) {
  const existingCount = await prisma.settlement.count({ where: { agencyId } });

  if (existingCount > 0) {
    return;
  }

  const now = new Date();
  const periodStart = new Date(now);
  periodStart.setMonth(periodStart.getMonth() - 1);
  periodStart.setDate(1);
  periodStart.setHours(0, 0, 0, 0);

  const periodEnd = new Date(periodStart);
  periodEnd.setMonth(periodEnd.getMonth() + 1);
  periodEnd.setDate(0);
  periodEnd.setHours(23, 59, 59, 999);

  const settlement = await prisma.settlement.create({
    data: {
      agencyId,
      periodStart,
      periodEnd,
      totalRevenue: 2400,
      platformFee: 480,
      agencyPayout: 576,
      artistPayout: 1344,
      status: SettlementStatus.PENDING,
      requestedBy: 'seed',
    },
  });

  await prisma.settlementPayout.createMany({
    data: [
      {
        settlementId: settlement.id,
        recipientType: SettlementRecipientType.AGENCY,
        agencyId,
        walletAddress: agencyWalletAddress,
        shareBps: 3000,
        amountUsd: 576,
        amountKtn: 4800,
      },
      {
        settlementId: settlement.id,
        recipientType: SettlementRecipientType.ARTIST,
        artistProfileId,
        walletAddress: artistWalletAddress,
        shareBps: 7000,
        amountUsd: 1344,
        amountKtn: 11200,
      },
    ],
  });
}

async function main() {
  console.log('Seeding K-TOON development data...');

  const users = await seedDevUsers();
  const user = users.find((item) => item.role === Role.USER);
  const artist = users.find((item) => item.role === Role.ARTIST);
  const agencyAdmin = users.find((item) => item.role === Role.AGENCY_ADMIN);

  if (!user || !artist || !artist.walletAddress || !agencyAdmin) {
    throw new Error('Required development users were not created.');
  }

  const agency = await findOrCreateAgency();
  await assignAgencyAdmin(agencyAdmin.id, agency.id);
  const artistGroup = await findOrCreateArtistGroup(agency.id);
  const artistProfile = await seedArtistProfile(artist, artistGroup.id);
  const genres = await seedGenres();
  const series = await seedSeries(artistGroup.id, genres);

  await seedUserActivity(user, series);
  await seedExchangeRate();
  await seedSettlements(
    agency.id,
    artistProfile.id,
    agency.walletAddress ?? 'DevAgencyTreasuryWallet111111111111111',
    artist.walletAddress,
  );

  console.table(
    users.map((item) => ({
      role: item.role,
      email: item.email,
      nickname: item.nickname,
      wallet: item.walletAddress,
    })),
  );
  console.log('Seeding completed.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
