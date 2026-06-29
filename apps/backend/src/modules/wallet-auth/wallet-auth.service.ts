import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Language, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { SignatureService } from '../signature/signature.service.js';
import { AuthTokenService } from '../../common/auth/auth-token.service.js';

const NONCE_TTL_MS = 5 * 60 * 1000;

const DEV_ACCOUNT_EMAIL_BY_ROLE: Record<Role, string> = {
  [Role.USER]: 'dev-user-1@ktoon.com',
  [Role.ARTIST]: 'dev-artist-1@ktoon.com',
  [Role.AGENCY_ADMIN]: 'dev-agency-admin-1@ktoon.com',
  [Role.SUPER_ADMIN]: 'dev-super-admin-1@ktoon.com',
};

@Injectable()
export class WalletAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signatureService: SignatureService,
    private readonly authTokenService: AuthTokenService,
  ) {}

  async createNonce(walletAddress: string) {
    const nonce = randomBytes(16).toString('hex');
    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + NONCE_TTL_MS);
    const message = [
      'K-TOON wallet authentication',
      `Wallet: ${walletAddress}`,
      `Nonce: ${nonce}`,
      `Issued At: ${issuedAt.toISOString()}`,
      'Only sign this message on ktoon.local or trusted K-TOON domains.',
    ].join('\n');

    await this.prisma.walletAuthNonce.create({
      data: {
        walletAddress,
        nonce,
        message,
        expiresAt,
      },
    });

    return { walletAddress, nonce, message, expiresAt };
  }

  async verifyWallet(input: {
    walletAddress: string;
    nonce: string;
    signature: string;
  }) {
    const challenge = await this.prisma.walletAuthNonce.findUnique({
      where: { nonce: input.nonce },
    });

    if (!challenge || challenge.walletAddress !== input.walletAddress) {
      throw new UnauthorizedException('Invalid wallet challenge.');
    }

    if (challenge.consumedAt) {
      throw new UnauthorizedException('Wallet challenge was already used.');
    }

    if (challenge.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Wallet challenge expired.');
    }

    const valid = this.signatureService.verify(
      input.signature,
      challenge.message,
      input.walletAddress,
    );

    if (!valid) {
      throw new UnauthorizedException('Wallet signature verification failed.');
    }

    let user = await this.prisma.user.findFirst({
      where: { walletAddress: input.walletAddress },
      select: {
        id: true,
        email: true,
        nickname: true,
        role: true,
        walletAddress: true,
        ktnBalance: true,
      },
    });

    if (!user) {
      if (process.env.NODE_ENV === 'production') {
        throw new BadRequestException(
          'No K-TOON user is linked to this walletAddress yet.',
        );
      }

      user = await this.prisma.user.upsert({
        where: { email: 'dev-user-1@ktoon.com' },
        update: { walletAddress: input.walletAddress },
        create: {
          email: 'dev-user-1@ktoon.com',
          nickname: 'CryptoReader_99',
          role: Role.USER,
          walletAddress: input.walletAddress,
          ktnBalance: 12500,
          preferredLang: Language.KO,
        },
        select: {
          id: true,
          email: true,
          nickname: true,
          role: true,
          walletAddress: true,
          ktnBalance: true,
        },
      });
    }

    await this.prisma.walletAuthNonce.update({
      where: { id: challenge.id },
      data: { consumedAt: new Date() },
    });

    const auth = this.authTokenService.issue({
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      role: user.role,
      walletAddress: user.walletAddress,
    });

    return {
      user: {
        ...user,
        ktnBalance: user.ktnBalance.toString(),
      },
      auth,
      authenticatedAt: new Date(),
    };
  }

  async createDevSession(role: Role) {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException('Development sessions are disabled.');
    }

    const user = await this.prisma.user.findUnique({
      where: { email: DEV_ACCOUNT_EMAIL_BY_ROLE[role] },
      select: {
        id: true,
        email: true,
        nickname: true,
        role: true,
        walletAddress: true,
        ktnBalance: true,
      },
    });

    if (!user) {
      throw new NotFoundException(
        `Development account is not seeded for role ${role}. Run npm run db:seed first.`,
      );
    }

    const auth = this.authTokenService.issue({
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      role: user.role,
      walletAddress: user.walletAddress,
    });

    return {
      user: {
        ...user,
        ktnBalance: user.ktnBalance.toString(),
      },
      auth,
      authenticatedAt: new Date(),
    };
  }
}
