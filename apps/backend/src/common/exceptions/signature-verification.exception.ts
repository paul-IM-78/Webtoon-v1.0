import { UnauthorizedException } from '@nestjs/common';

/**
 * Thrown when a request's Ed25519 signature cannot be verified.
 * Returns HTTP 401 Unauthorized.
 */
export class SignatureVerificationException extends UnauthorizedException {
  constructor(reason: string) {
    super({
      error: 'SIGNATURE_VERIFICATION_FAILED',
      message: `Signature verification failed: ${reason}`,
    });
  }
}
