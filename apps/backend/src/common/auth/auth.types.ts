import type { Role } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  email: string;
  nickname: string;
  role: Role;
  walletAddress: string | null;
}

export interface AuthTokenPayload extends AuthenticatedUser {
  exp: number;
}

