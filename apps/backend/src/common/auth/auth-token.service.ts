import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { AuthTokenPayload, AuthenticatedUser } from './auth.types.js';

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;

@Injectable()
export class AuthTokenService {
  issue(user: AuthenticatedUser) {
    const expiresAt = new Date(Date.now() + TOKEN_TTL_SECONDS * 1000);
    const payload: AuthTokenPayload = {
      ...user,
      exp: Math.floor(expiresAt.getTime() / 1000),
    };
    const encodedPayload = this.encode(payload);
    const signature = this.sign(encodedPayload);

    return {
      accessToken: `${encodedPayload}.${signature}`,
      tokenType: 'Bearer',
      expiresAt,
    };
  }

  verify(token: string): AuthenticatedUser {
    const [encodedPayload, signature] = token.split('.');

    if (!encodedPayload || !signature) {
      throw new UnauthorizedException('Invalid authentication token.');
    }

    const expectedSignature = this.sign(encodedPayload);
    const signatureBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (
      signatureBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(signatureBuffer, expectedBuffer)
    ) {
      throw new UnauthorizedException('Invalid authentication token.');
    }

    const payload = this.decode(encodedPayload);

    if (payload.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException('Authentication token expired.');
    }

    return {
      id: payload.id,
      email: payload.email,
      nickname: payload.nickname,
      role: payload.role,
      walletAddress: payload.walletAddress,
    };
  }

  private encode(payload: AuthTokenPayload) {
    return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  }

  private decode(encodedPayload: string): AuthTokenPayload {
    try {
      return JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as AuthTokenPayload;
    } catch {
      throw new UnauthorizedException('Invalid authentication token.');
    }
  }

  private sign(encodedPayload: string) {
    return createHmac('sha256', this.secret)
      .update(encodedPayload)
      .digest('base64url');
  }

  private get secret() {
    if (process.env.AUTH_TOKEN_SECRET) {
      return process.env.AUTH_TOKEN_SECRET;
    }

    if (process.env.NODE_ENV === 'production') {
      throw new Error('AUTH_TOKEN_SECRET is required in production.');
    }

    return 'local-development-auth-token-secret-change-before-production';
  }
}
