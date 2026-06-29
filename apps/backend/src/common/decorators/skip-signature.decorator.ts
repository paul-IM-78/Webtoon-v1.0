import { SetMetadata } from '@nestjs/common';

/**
 * Metadata key for the SkipSignature decorator
 */
export const SKIP_SIGNATURE_KEY = 'skipSignature';

/**
 * @SkipSignature()
 *
 * Decorator that marks a route handler or controller as exempt from
 * Ed25519 signature verification. Useful for:
 *   - Health check endpoints
 *   - Public read-only endpoints
 *   - Status query endpoints
 *
 * Usage:
 *   @SkipSignature()
 *   @Get('/health')
 *   healthCheck() { ... }
 */
export const SkipSignature = () => SetMetadata(SKIP_SIGNATURE_KEY, true);
