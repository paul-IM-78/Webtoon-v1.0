import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from '@solana/spl-token';
import bs58 from 'bs58';

const ENV_PATH = resolve(process.cwd(), '.env');
const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const COMMITMENT = process.env.SOLANA_COMMITMENT || 'confirmed';
const INITIAL_SUPPLY = 1_000_000_000_000n;
const DECIMALS = 8;
const AIRDROP_AMOUNTS = [1, 0.5, 0.2, 0.1];

function loadDotEnv() {
  if (!existsSync(ENV_PATH)) return new Map<string, string>();

  const map = new Map<string, string>();
  for (const line of readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^["']|["']$/g, '');
    map.set(key, value);
    process.env[key] ??= value;
  }
  return map;
}

function writeEnv(updates: Record<string, string>) {
  const existing = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, 'utf8') : '';
  const lines = existing.split(/\r?\n/);
  const seen = new Set<string>();

  const next = lines.map((line) => {
    const match = line.match(/^\s*([^#][^=]+)=(.*)$/);
    if (!match) return line;

    const key = match[1].trim();
    if (!(key in updates)) return line;

    seen.add(key);
    return `${key}=${updates[key]}`;
  });

  for (const [key, value] of Object.entries(updates)) {
    if (!seen.has(key)) next.push(`${key}=${value}`);
  }

  writeFileSync(ENV_PATH, `${next.filter((line, index) => line !== '' || index < next.length - 1).join('\n')}\n`);
}

function payerFromEnv(secret?: string) {
  if (!secret) return null;
  const trimmed = secret.trim();
  const secretBytes = trimmed.startsWith('[')
    ? Uint8Array.from(JSON.parse(trimmed) as number[])
    : bs58.decode(trimmed);
  return Keypair.fromSecretKey(secretBytes);
}

async function requestAirdropIfNeeded(connection: Connection, payer: Keypair) {
  const balance = await connection.getBalance(payer.publicKey, COMMITMENT as any);
  if (balance >= 0.5 * LAMPORTS_PER_SOL) return balance;

  let lastError: unknown;
  for (const amount of AIRDROP_AMOUNTS) {
    try {
      const signature = await connection.requestAirdrop(
        payer.publicKey,
        Math.round(amount * LAMPORTS_PER_SOL),
      );
      const blockhash = await connection.getLatestBlockhash(COMMITMENT as any);
      await connection.confirmTransaction(
        {
          signature,
          blockhash: blockhash.blockhash,
          lastValidBlockHeight: blockhash.lastValidBlockHeight,
        },
        COMMITMENT as any,
      );
      return connection.getBalance(payer.publicKey, COMMITMENT as any);
    } catch (error) {
      lastError = error;
      console.warn(`[WARN] airdrop ${amount} SOL failed; trying a smaller amount.`);
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function main() {
  const env = loadDotEnv();
  const connection = new Connection(process.env.SOLANA_RPC_URL || RPC_URL, COMMITMENT as any);
  const existingPayer = payerFromEnv(env.get('SOLANA_PAYER_SECRET_KEY') || env.get('SOLANA_PRIVATE_KEY'));
  const payer = existingPayer || Keypair.generate();

  writeEnv({
    SOLANA_SIMULATION: 'false',
    SOLANA_RPC_URL: process.env.SOLANA_RPC_URL || RPC_URL,
    SOLANA_COMMITMENT: COMMITMENT,
    SOLANA_PAYER_SECRET_KEY: bs58.encode(payer.secretKey),
  });

  const balance = await requestAirdropIfNeeded(connection, payer);
  const mint = env.get('KTN_MINT_ADDRESS')
    ? env.get('KTN_MINT_ADDRESS')!
    : (
        await createMint(
          connection,
          payer,
          payer.publicKey,
          payer.publicKey,
          DECIMALS,
          undefined,
          { commitment: COMMITMENT as any },
        )
      ).toBase58();

  const tokenAccount = await getOrCreateAssociatedTokenAccount(
    connection,
    payer,
    new PublicKey(mint),
    payer.publicKey,
    undefined,
    COMMITMENT as any,
  );

  if (tokenAccount.amount === 0n) {
    await mintTo(
      connection,
      payer,
      new PublicKey(mint),
      tokenAccount.address,
      payer,
      INITIAL_SUPPLY,
      [],
      { commitment: COMMITMENT as any },
    );
  }

  writeEnv({
    SOLANA_SIMULATION: 'false',
    SOLANA_RPC_URL: process.env.SOLANA_RPC_URL || RPC_URL,
    SOLANA_COMMITMENT: COMMITMENT,
    SOLANA_PAYER_SECRET_KEY: bs58.encode(payer.secretKey),
    KTN_MINT_ADDRESS: mint,
    NEXT_PUBLIC_KTN_MINT_ADDRESS: mint,
  });

  console.log(`[PASS] payer pubkey: ${payer.publicKey.toBase58()}`);
  console.log(`[PASS] payer SOL balance: ${(balance / LAMPORTS_PER_SOL).toFixed(6)} SOL`);
  console.log(`[PASS] KTN mint: ${mint}`);
  console.log(`[PASS] payer ATA: ${tokenAccount.address.toBase58()}`);
  console.log('[PASS] .env updated without printing payer secret');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
