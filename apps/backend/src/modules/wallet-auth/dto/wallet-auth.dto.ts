import { IsString, Matches } from 'class-validator';

const BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]+$/;

export class CreateWalletNonceDto {
  @IsString()
  @Matches(BASE58_REGEX)
  walletAddress!: string;
}

export class VerifyWalletDto {
  @IsString()
  @Matches(BASE58_REGEX)
  walletAddress!: string;

  @IsString()
  nonce!: string;

  @IsString()
  @Matches(BASE58_REGEX)
  signature!: string;
}
