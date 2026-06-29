import { Global, Module } from '@nestjs/common';
import { SignatureService } from './signature.service.js';

/**
 * SignatureModule
 *
 * Provides Ed25519 signature verification as a global service.
 * Marked @Global so the SignatureVerificationGuard can inject it
 * from any module without explicit imports.
 */
@Global()
@Module({
  providers: [SignatureService],
  exports: [SignatureService],
})
export class SignatureModule {}
