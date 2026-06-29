import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Connection,
  Keypair,
  PublicKey,
  LAMPORTS_PER_SOL,
  sendAndConfirmTransaction,
  Transaction,
} from '@solana/web3.js';
import {
  createAssociatedTokenAccountInstruction,
  createTransferInstruction,
  getAccount,
  getAssociatedTokenAddress,
  getMint,
} from '@solana/spl-token';
import bs58 from 'bs58';

type CheckStatus = 'PASS' | 'WARN' | 'FAIL' | 'SKIP';

interface CheckResult {
  name: string;
  status: CheckStatus;
  detail: string;
}

const REQUIRED_ENV = [
  'SOLANA_SIMULATION',
  'SOLANA_RPC_URL',
  'SOLANA_PAYER_SECRET_KEY',
  'KTN_MINT_ADDRESS',
];

function loadDotEnv() {
  const envPath = resolve(process.cwd(), '.env');
  if (!existsSync(envPath)) return;

  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    process.env[key] ??= value.replace(/^["']|["']$/g, '');
  }
}

function mask(value: string) {
  if (value.length <= 12) return `${value.slice(0, 2)}...`;
  return `${value.slice(0, 6)}...${value.slice(-6)}`;
}

function result(name: string, status: CheckStatus, detail: string): CheckResult {
  return { name, status, detail };
}

function getPayerKeypair() {
  const secret = process.env.SOLANA_PAYER_SECRET_KEY || process.env.SOLANA_PRIVATE_KEY;
  if (!secret) return null;

  const trimmed = secret.trim();
  const secretBytes = trimmed.startsWith('[')
    ? Uint8Array.from(JSON.parse(trimmed) as number[])
    : bs58.decode(trimmed);

  return Keypair.fromSecretKey(secretBytes);
}

async function ensureAta(
  connection: Connection,
  payer: Keypair,
  mint: PublicKey,
  owner: PublicKey,
  checks: CheckResult[],
) {
  const ata = await getAssociatedTokenAddress(mint, owner);

  try {
    await getAccount(connection, ata);
    checks.push(result('recipient ATA', 'PASS', `exists: ${ata.toBase58()}`));
  } catch {
    const transaction = new Transaction().add(
      createAssociatedTokenAccountInstruction(payer.publicKey, ata, owner, mint),
    );
    const signature = await sendAndConfirmTransaction(connection, transaction, [payer], {
      commitment: process.env.SOLANA_COMMITMENT || 'confirmed',
    });
    checks.push(
      result('recipient ATA', 'PASS', `created: ${ata.toBase58()} tx=${signature}`),
    );
  }

  return ata;
}

function decimalToBaseUnits(amount: string, decimals: number) {
  const normalized = amount.trim();
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    throw new Error(`Invalid token amount: ${amount}`);
  }

  const [whole, fraction = ''] = normalized.split('.');
  const paddedFraction = fraction.padEnd(decimals, '0').slice(0, decimals);
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(paddedFraction || '0');
}

async function main() {
  loadDotEnv();

  const checks: CheckResult[] = [];
  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
  const commitment = process.env.SOLANA_COMMITMENT || 'confirmed';
  const connection = new Connection(rpcUrl, commitment as any);

  for (const key of REQUIRED_ENV) {
    const value = process.env[key];
    checks.push(
      result(
        `env ${key}`,
        value ? 'PASS' : 'FAIL',
        value
          ? key.includes('SECRET')
            ? 'set'
            : key.includes('MINT')
              ? mask(value)
              : value
          : 'missing',
      ),
    );
  }

  if (process.env.SOLANA_SIMULATION === 'true') {
    checks.push(
      result(
        'live mode',
        'FAIL',
        'SOLANA_SIMULATION must be false for a devnet live rehearsal.',
      ),
    );
  }

  const health = await connection.getVersion();
  checks.push(result('devnet RPC', 'PASS', `version ${health['solana-core']}`));

  const payer = getPayerKeypair();
  if (!payer) {
    checks.push(result('payer keypair', 'FAIL', 'SOLANA_PAYER_SECRET_KEY is missing.'));
    return printAndExit(checks);
  }

  checks.push(result('payer keypair', 'PASS', `pubkey ${payer.publicKey.toBase58()}`));
  const payerSol = (await connection.getBalance(payer.publicKey)) / LAMPORTS_PER_SOL;
  checks.push(
    result(
      'payer SOL balance',
      payerSol > 0.02 ? 'PASS' : 'WARN',
      `${payerSol.toFixed(6)} SOL`,
    ),
  );

  const mintAddress = process.env.KTN_MINT_ADDRESS;
  if (!mintAddress) return printAndExit(checks);

  const mint = new PublicKey(mintAddress);
  const mintInfo = await getMint(connection, mint);
  checks.push(
    result(
      'KTN mint',
      'PASS',
      `decimals=${mintInfo.decimals} supply=${mintInfo.supply.toString()}`,
    ),
  );

  const sourceAta = await getAssociatedTokenAddress(mint, payer.publicKey);
  try {
    const sourceAccount = await getAccount(connection, sourceAta);
    checks.push(
      result(
        'payer source ATA',
        sourceAccount.amount > 0n ? 'PASS' : 'WARN',
        `ata=${sourceAta.toBase58()} amount=${sourceAccount.amount.toString()}`,
      ),
    );
  } catch {
    checks.push(
      result('payer source ATA', 'FAIL', `missing source token account: ${sourceAta.toBase58()}`),
    );
  }

  const recipient = process.env.SOLANA_REHEARSAL_RECIPIENT;
  const amount = process.env.SOLANA_REHEARSAL_TRANSFER_AMOUNT;

  if (!recipient || !amount) {
    checks.push(
      result(
        'optional transfer',
        'SKIP',
        'Set SOLANA_REHEARSAL_RECIPIENT and SOLANA_REHEARSAL_TRANSFER_AMOUNT to send a small devnet transfer.',
      ),
    );
    return printAndExit(checks);
  }

  const recipientWallet = new PublicKey(recipient);
  const recipientAta = await ensureAta(connection, payer, mint, recipientWallet, checks);
  const baseUnits = decimalToBaseUnits(amount, mintInfo.decimals);
  const transaction = new Transaction().add(
    createTransferInstruction(sourceAta, recipientAta, payer.publicKey, baseUnits),
  );
  const signature = await sendAndConfirmTransaction(connection, transaction, [payer], {
    commitment: commitment as any,
  });
  checks.push(result('small SPL transfer', 'PASS', `amount=${amount} tx=${signature}`));

  printAndExit(checks);
}

function printAndExit(checks: CheckResult[]) {
  for (const check of checks) {
    console.log(`[${check.status}] ${check.name}: ${check.detail}`);
  }

  const failed = checks.some((check) => check.status === 'FAIL');
  process.exitCode = failed ? 1 : 0;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
