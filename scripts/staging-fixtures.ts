import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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

function loadDotEnv() {
  const envPath = resolve(process.cwd(), process.env.STAGING_ENV_FILE ?? '.env');
  if (!existsSync(envPath)) return;

  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    process.env[key] ??= value.replace(/^["']|["']$/g, '');
  }
}

function requireSafety() {
  if (process.env.STAGING_FIXTURE_CONFIRM !== 'create-staging-fixtures') {
    throw new Error(
      'Refusing to create staging fixtures. Set STAGING_FIXTURE_CONFIRM=create-staging-fixtures.',
    );
  }

  const databaseUrl = process.env.DATABASE_URL ?? '';
  const frontendUrl = process.env.FRONTEND_URL ?? process.env.CORS_ORIGIN ?? '';
  const allowLocal = process.env.STAGING_FIXTURE_ALLOW_LOCAL === 'true';
  const looksSafe =
    /staging|localhost|127\.0\.0\.1|ktoon_dev/i.test(`${databaseUrl} ${frontendUrl}`);

  if (!looksSafe && !allowLocal) {
    throw new Error(
      'Refusing to create fixtures because DATABASE_URL/FRONTEND_URL does not look like staging or local.',
    );
  }
}

function connectionString() {
  return (
    process.env.DATABASE_URL ??
    'postgresql://ktoon_admin:ktoon_secret@localhost:5433/ktoon_dev?schema=public'
  );
}

function appUrl(path: string) {
  const base = (process.env.FRONTEND_URL ?? 'https://staging.example.invalid').replace(
    /\/+$/,
    '',
  );
  return `${base}${path}`;
}

function apiUrl(path: string) {
  const base = (process.env.API_BASE_URL ?? 'https://staging-api.example.invalid/api/v1').replace(
    /\/+$/,
    '',
  );
  return `${base}${path}`;
}

const accounts = [
  {
    email: 'qa+user@staging.example.invalid',
    nickname: 'StagingQaReader',
    role: Role.USER,
    walletAddress: 'StagingQaUserWallet111111111111111111',
    ktnBalance: 5000,
  },
  {
    email: 'qa+artist@staging.example.invalid',
    nickname: 'StagingQaArtist',
    role: Role.ARTIST,
    walletAddress: 'StagingQaArtistWallet111111111111111',
    ktnBalance: 5000,
  },
  {
    email: 'qa+agency-admin@staging.example.invalid',
    nickname: 'StagingQaAgencyAdmin',
    role: Role.AGENCY_ADMIN,
    walletAddress: 'StagingQaAgencyAdminWallet111111111',
    ktnBalance: 5000,
  },
  {
    email: 'qa+super-admin@staging.example.invalid',
    nickname: 'StagingQaSuperAdmin',
    role: Role.SUPER_ADMIN,
    walletAddress: 'StagingQaSuperAdminWallet1111111111',
    ktnBalance: 5000,
  },
] as const;

async function main() {
  loadDotEnv();
  requireSafety();

  const pool = new pg.Pool({ connectionString: connectionString() });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const users = new Map<Role, { id: string; walletAddress: string | null }>();

    for (const account of accounts) {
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
        select: { id: true, role: true, walletAddress: true },
      });
      users.set(user.role, user);
    }

    const agency = await prisma.agency.upsert({
      where: { name: 'Staging QA Agency' },
      update: {
        businessNumber: 'STAGING-QA-AGENCY',
        agencyShareBps: 3000,
        walletAddress: 'StagingQaAgencyTreasury111111111111',
        ktnBalance: 100000,
      },
      create: {
        name: 'Staging QA Agency',
        businessNumber: 'STAGING-QA-AGENCY',
        agencyShareBps: 3000,
        walletAddress: 'StagingQaAgencyTreasury111111111111',
        ktnBalance: 100000,
      },
    });

    const agencyAdmin = users.get(Role.AGENCY_ADMIN);
    if (!agencyAdmin) throw new Error('Missing staging AGENCY_ADMIN fixture.');
    await prisma.agencyAdmin.upsert({
      where: { userId_agencyId: { userId: agencyAdmin.id, agencyId: agency.id } },
      update: {},
      create: { userId: agencyAdmin.id, agencyId: agency.id },
    });

    const group =
      (await prisma.artistGroup.findFirst({ where: { name: 'Staging QA Originals' } })) ??
      (await prisma.artistGroup.create({
        data: { name: 'Staging QA Originals', agencyId: agency.id },
      }));
    await prisma.artistGroup.update({ where: { id: group.id }, data: { agencyId: agency.id } });

    const artist = users.get(Role.ARTIST);
    if (!artist) throw new Error('Missing staging ARTIST fixture.');
    const artistProfile = await prisma.artistProfile.upsert({
      where: { userId: artist.id },
      update: {
        penName: 'Staging QA Artist',
        bio: 'Disposable staging artist profile for release rehearsals.',
        groups: { connect: { id: group.id } },
      },
      create: {
        userId: artist.id,
        penName: 'Staging QA Artist',
        bio: 'Disposable staging artist profile for release rehearsals.',
        groups: { connect: { id: group.id } },
      },
    });

    await prisma.groupShareRule.upsert({
      where: { groupId_artistProfileId: { groupId: group.id, artistProfileId: artistProfile.id } },
      update: { shareBps: 7000 },
      create: { groupId: group.id, artistProfileId: artistProfile.id, shareBps: 7000 },
    });

    const genre = await prisma.genre.upsert({
      where: { name: 'Staging QA' },
      update: {},
      create: { name: 'Staging QA' },
    });

    const series = await prisma.series.upsert({
      where: { slug: 'staging-qa-release-series' },
      update: {
        title: 'Staging QA Release Series',
        description: 'Disposable staging series used for release rehearsal flows.',
        shortDescription: 'Disposable staging release QA series.',
        coverImageUrl: appUrl('/qa-assets/staging-cover.png'),
        bannerImageUrl: appUrl('/qa-assets/staging-banner.png'),
        ageRating: '12+',
        updateDay: UpdateDay.MON,
        status: SeriesStatus.ONGOING,
        originalLang: Language.KO,
        viewCount: 12000,
        likeCount: 120,
        favoriteCount: 45,
        ratingAverage: 4.8,
        ratingCount: 25,
        isFeatured: false,
        isWaitFree: true,
        seoTitle: 'Staging QA Release Series',
        seoDescription: 'Disposable staging release QA series.',
        artistGroupId: group.id,
        genres: { set: [{ id: genre.id }] },
      },
      create: {
        slug: 'staging-qa-release-series',
        title: 'Staging QA Release Series',
        description: 'Disposable staging series used for release rehearsal flows.',
        shortDescription: 'Disposable staging release QA series.',
        coverImageUrl: appUrl('/qa-assets/staging-cover.png'),
        bannerImageUrl: appUrl('/qa-assets/staging-banner.png'),
        ageRating: '12+',
        updateDay: UpdateDay.MON,
        status: SeriesStatus.ONGOING,
        originalLang: Language.KO,
        viewCount: 12000,
        likeCount: 120,
        favoriteCount: 45,
        ratingAverage: 4.8,
        ratingCount: 25,
        isFeatured: false,
        isWaitFree: true,
        seoTitle: 'Staging QA Release Series',
        seoDescription: 'Disposable staging release QA series.',
        artistGroupId: group.id,
        genres: { connect: [{ id: genre.id }] },
      },
    });

    const freeEpisode = await upsertEpisode(prisma, series.id, 1, EpisodeAccessType.FREE);
    const paidEpisode = await upsertEpisode(prisma, series.id, 2, EpisodeAccessType.PAID);

    const reader = users.get(Role.USER);
    if (!reader) throw new Error('Missing staging USER fixture.');
    await prisma.favorite.upsert({
      where: { userId_seriesId: { userId: reader.id, seriesId: series.id } },
      update: {},
      create: { userId: reader.id, seriesId: series.id },
    });

    await prisma.readHistory.upsert({
      where: { userId_episodeId: { userId: reader.id, episodeId: freeEpisode.id } },
      update: { scrollPosition: 32, readAt: new Date() },
      create: { userId: reader.id, episodeId: freeEpisode.id, scrollPosition: 32 },
    });

    const cardPayment =
      (await prisma.payment.findFirst({
        where: {
          userId: reader.id,
          episodeId: paidEpisode.id,
          method: PaymentMethod.CARD,
          externalTxId: 'cs_rehearsal_staging',
        },
      })) ??
      (await prisma.payment.create({
        data: {
          userId: reader.id,
          episodeId: paidEpisode.id,
          method: PaymentMethod.CARD,
          status: PaymentStatus.PENDING,
          amount: 1.99,
          externalTxId: 'cs_rehearsal_staging',
        },
      }));

    const settlement =
      (await prisma.settlement.findFirst({
        where: { agencyId: agency.id, requestedBy: 'staging release QA' },
      })) ??
      (await prisma.settlement.create({
        data: {
          agencyId: agency.id,
          periodStart: new Date('2026-01-01T00:00:00.000Z'),
          periodEnd: new Date('2026-01-31T23:59:59.999Z'),
          totalRevenue: 120,
          platformFee: 24,
          agencyPayout: 28.8,
          artistPayout: 67.2,
          status: SettlementStatus.PENDING,
          requestedBy: 'staging release QA',
        },
      }));

    await prisma.settlementPayout.deleteMany({ where: { settlementId: settlement.id } });
    await prisma.settlementPayout.createMany({
      data: [
        {
          settlementId: settlement.id,
          recipientType: SettlementRecipientType.AGENCY,
          agencyId: agency.id,
          walletAddress: agency.walletAddress,
          shareBps: 3000,
          amountUsd: 28.8,
          amountKtn: 240,
        },
        {
          settlementId: settlement.id,
          recipientType: SettlementRecipientType.ARTIST,
          artistProfileId: artistProfile.id,
          walletAddress: artist.walletAddress,
          shareBps: 7000,
          amountUsd: 67.2,
          amountKtn: 560,
        },
      ],
    });

    const alert = await prisma.opsAlert.upsert({
      where: { source_refId: { source: 'QA_STAGING', refId: 'staging-release-alert' } },
      update: {
        title: 'Staging release QA alert',
        severity: 'HIGH',
        status: 'OPEN',
        assignee: null,
        notes: null,
        details: { paymentId: cardPayment.id, seriesId: series.id },
      },
      create: {
        source: 'QA_STAGING',
        refId: 'staging-release-alert',
        title: 'Staging release QA alert',
        severity: 'HIGH',
        status: 'OPEN',
        details: { paymentId: cardPayment.id, seriesId: series.id },
      },
    });

    console.log('Staging QA fixtures ready.');
    console.table([
      { name: 'reader', value: 'qa+user@staging.example.invalid' },
      { name: 'artist', value: 'qa+artist@staging.example.invalid' },
      { name: 'agencyAdmin', value: 'qa+agency-admin@staging.example.invalid' },
      { name: 'superAdmin', value: 'qa+super-admin@staging.example.invalid' },
      { name: 'seriesId', value: series.id },
      { name: 'freeEpisodeId', value: freeEpisode.id },
      { name: 'paidEpisodeId', value: paidEpisode.id },
      { name: 'stripePaymentId', value: cardPayment.id },
      { name: 'settlementId', value: settlement.id },
      { name: 'opsAlertId', value: alert.id },
      { name: 'apiHealth', value: apiUrl('/health') },
    ]);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

async function upsertEpisode(
  prisma: PrismaClient,
  seriesId: string,
  episodeNumber: number,
  accessType: EpisodeAccessType,
) {
  const episode = await prisma.episode.upsert({
    where: { seriesId_episodeNumber: { seriesId, episodeNumber } },
    update: {
      title: episodeNumber === 1 ? 'Staging QA Free Episode' : 'Staging QA Paid Episode',
      accessType,
      priceFiat: accessType === EpisodeAccessType.PAID ? 1.99 : null,
      priceKtn: accessType === EpisodeAccessType.PAID ? 5 : null,
      imagePrefix: `https://picsum.photos/seed/staging-qa-${episodeNumber}`,
      publishedAt: new Date(),
    },
    create: {
      seriesId,
      episodeNumber,
      title: episodeNumber === 1 ? 'Staging QA Free Episode' : 'Staging QA Paid Episode',
      accessType,
      priceFiat: accessType === EpisodeAccessType.PAID ? 1.99 : null,
      priceKtn: accessType === EpisodeAccessType.PAID ? 5 : null,
      imagePrefix: `https://picsum.photos/seed/staging-qa-${episodeNumber}`,
      publishedAt: new Date(),
    },
  });

  for (let sortOrder = 1; sortOrder <= 3; sortOrder += 1) {
    await prisma.episodeImage.upsert({
      where: { episodeId_sortOrder: { episodeId: episode.id, sortOrder } },
      update: {
        url: `https://picsum.photos/seed/staging-qa-${episodeNumber}-${sortOrder}/800/1200`,
        width: 800,
        height: 1200,
      },
      create: {
        episodeId: episode.id,
        sortOrder,
        url: `https://picsum.photos/seed/staging-qa-${episodeNumber}-${sortOrder}/800/1200`,
        width: 800,
        height: 1200,
      },
    });
  }

  return episode;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
