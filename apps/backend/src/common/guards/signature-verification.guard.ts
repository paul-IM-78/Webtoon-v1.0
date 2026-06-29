import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { SignatureService } from '../../modules/signature/signature.service.js';
import { SignatureVerificationException } from '../exceptions/index.js';
import { SKIP_SIGNATURE_KEY } from '../decorators/skip-signature.decorator.js';

/**
 * SignatureVerificationGuard
 *
 * NestJS Guard that intercepts incoming requests and verifies the Ed25519
 * digital signature before allowing the request to proceed.
 *
 * Expected request body fields:
 *   - signature:     Base58-encoded Ed25519 signature
 *   - message:       UTF-8 plaintext message that was signed
 *   - walletAddress: Base58-encoded Solana public key
 *
 * If any field is missing or the signature is invalid, the guard throws
 * SignatureVerificationException (HTTP 401).
 *
 * Use the @SkipSignature() decorator to bypass verification on specific routes.
 */
@Injectable()
export class SignatureVerificationGuard implements CanActivate {
  private readonly logger = new Logger(SignatureVerificationGuard.name);

  constructor(
    private readonly signatureService: SignatureService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // Check if route is decorated with @SkipSignature()
    const skipSignature = this.reflector.getAllAndOverride<boolean>(
      SKIP_SIGNATURE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (skipSignature) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const { signature, message, walletAddress } = request.body as Record<
      string,
      unknown
    >;

    // Validate presence of all required fields
    if (!signature || typeof signature !== 'string') {
      this.logger.warn(
        'Request rejected: missing or invalid "signature" field',
      );
      throw new SignatureVerificationException(
        'Missing required field: signature (base58-encoded)',
      );
    }

    if (!message || typeof message !== 'string') {
      this.logger.warn('Request rejected: missing or invalid "message" field');
      throw new SignatureVerificationException(
        'Missing required field: message (UTF-8 string)',
      );
    }

    if (!walletAddress || typeof walletAddress !== 'string') {
      this.logger.warn(
        'Request rejected: missing or invalid "walletAddress" field',
      );
      throw new SignatureVerificationException(
        'Missing required field: walletAddress (base58-encoded public key)',
      );
    }

    // Validate base58 format (basic regex check before crypto)
    const base58Regex = /^[1-9A-HJ-NP-Za-km-z]+$/;
    if (!base58Regex.test(signature)) {
      throw new SignatureVerificationException(
        'Invalid signature format: not a valid base58 string',
      );
    }
    if (!base58Regex.test(walletAddress)) {
      throw new SignatureVerificationException(
        'Invalid walletAddress format: not a valid base58 string',
      );
    }

    // Perform cryptographic verification
    const isValid = this.signatureService.verify(
      signature,
      message,
      walletAddress,
    );

    if (!isValid) {
      this.logger.warn(
        `Signature verification FAILED for wallet ${walletAddress.substring(0, 8)}...`,
      );
      throw new SignatureVerificationException(
        'Ed25519 signature does not match the provided walletAddress and message',
      );
    }

    this.logger.log(
      `Signature verified for wallet ${walletAddress.substring(0, 8)}...`,
    );
    return true;
  }
}
