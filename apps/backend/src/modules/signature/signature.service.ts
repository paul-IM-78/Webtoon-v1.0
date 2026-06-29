import { Injectable, Logger } from '@nestjs/common';
import nacl from 'tweetnacl';
import bs58 from 'bs58';

/**
 * SignatureService
 *
 * Provides Ed25519 signature verification using tweetnacl.
 * This is the core cryptographic primitive for wallet authentication.
 *
 * Flow:
 *  1. Client signs a message with their Solana wallet (Phantom, Solflare, etc.)
 *  2. Client sends { signature, message, walletAddress } to server
 *  3. Server uses this service to verify the signature matches the wallet
 */
@Injectable()
export class SignatureService {
  private readonly logger = new Logger(SignatureService.name);

  /**
   * Verifies an Ed25519 digital signature.
   *
   * @param signature - Base58-encoded signature bytes
   * @param message   - UTF-8 plaintext message that was signed
   * @param walletAddress - Base58-encoded Solana public key (wallet address)
   * @returns true if signature is valid, false otherwise
   */
  verify(signature: string, message: string, walletAddress: string): boolean {
    try {
      // Step 1: Decode the base58-encoded signature into raw bytes
      const signatureBytes = bs58.decode(signature);

      // Step 2: Encode the plaintext message to UTF-8 bytes
      const messageBytes = new TextEncoder().encode(message);

      // Step 3: Decode the base58-encoded wallet address (public key)
      const publicKeyBytes = bs58.decode(walletAddress);

      // Step 4: Validate byte lengths
      if (signatureBytes.length !== 64) {
        this.logger.warn(
          `Invalid signature length: expected 64 bytes, got ${signatureBytes.length}`,
        );
        return false;
      }

      if (publicKeyBytes.length !== 32) {
        this.logger.warn(
          `Invalid public key length: expected 32 bytes, got ${publicKeyBytes.length}`,
        );
        return false;
      }

      // Step 5: Verify using tweetnacl's Ed25519 detached signature verification
      const isValid = nacl.sign.detached.verify(
        messageBytes,
        signatureBytes,
        publicKeyBytes,
      );

      if (!isValid) {
        this.logger.warn(
          `Signature verification failed for wallet: ${walletAddress.substring(0, 8)}...`,
        );
      }

      return isValid;
    } catch (error: unknown) {
      // Catch base58 decode errors, buffer errors, etc.
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Signature verification threw an exception: ${errorMessage}`,
      );
      return false;
    }
  }
}
