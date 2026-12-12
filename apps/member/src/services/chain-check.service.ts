import { bcs } from '@mysten/sui/bcs';
import { SuiGrpcClient } from '@mysten/sui/grpc';
import { normalizeSuiAddress, toHex } from '@mysten/sui/utils';
import type { ReceiptChain } from '@octap/internal-sdk';
import type { Receipt } from './receipts.service';
import { t } from '@octap/shared/i18n';

/** One thing the page checked on the public record itself. */
export interface CheckLine {
  label: string;
  ok: boolean;
}

/** Sui's own public full nodes: the check never goes through OctaP. */
const FULL_NODES = {
  testnet: 'https://fullnode.testnet.sui.io:443',
  mainnet: 'https://fullnode.mainnet.sui.io:443',
} as const;

/** Past this, the record counts as unreachable rather than keeping the customer waiting. */
const TIMEOUT_MS = 10_000;

/** The functions only the account's own key can call: the chain refuses any other sender. */
const CUSTOMER_FUNCTIONS = new Set(['redeem', 'claim_voucher', 'use_voucher']);

/**
 * Reads the public record (Sui) straight from the browser and checks what the receipt says: each
 * confirmed step is there and succeeded; a step the customer approved was signed by the account's
 * own owner; a voucher's terms are locked. Throws when Sui can't be reached in time.
 */
export async function checkReceiptOnChain(receipt: Receipt): Promise<CheckLine[]> {
  const client = new SuiGrpcClient({
    network: receipt.chain.network,
    baseUrl: FULL_NODES[receipt.chain.network],
  });
  return withTimeout(runChecks(client, receipt), TIMEOUT_MS);
}

async function runChecks(client: SuiGrpcClient, receipt: Receipt): Promise<CheckLine[]> {
  const steps = receipt.kind === 'VOUCHER' ? receipt.steps : [receipt.step];
  const confirmed = steps.filter(
    (step) => step.ledger?.status === 'CONFIRMED' && step.ledger.digest,
  );
  const lines: CheckLine[] = [];

  const transactions = await Promise.all(
    confirmed.map((step) =>
      client.getTransaction({ digest: step.ledger!.digest!, include: { transaction: true } }),
    ),
  );
  lines.push({
    label: t('services.chainCheckService.itsInThePublicRecord'),
    ok:
      transactions.length > 0 &&
      transactions.every(
        (result) => result.$kind === 'Transaction' && result.Transaction.status.success,
      ),
  });

  const byCustomer = transactions.filter(
    (result, index) => confirmed[index].signedBy === 'CUSTOMER' && result.$kind === 'Transaction',
  );
  if (byCustomer.length > 0 && receipt.chain.creditAccountId) {
    const owner = await accountOwner(client, receipt.chain.creditAccountId);
    lines.push({
      label: t('services.chainCheckService.customerApprovedItFromTheirOwn'),
      ok: byCustomer.every((result) => {
        const data = result.Transaction?.transaction;
        const calls = (data?.commands ?? []).flatMap((command) =>
          'MoveCall' in command && command.MoveCall ? [command.MoveCall.function] : [],
        );
        return (
          !!data?.sender &&
          normalizeSuiAddress(data.sender) === owner &&
          calls.some((name) => CUSTOMER_FUNCTIONS.has(name))
        );
      }),
    });
  }

  if (receipt.kind === 'VOUCHER' && receipt.voucher.termsObjectId) {
    const { object } = await client.getObject({ objectId: receipt.voucher.termsObjectId });
    lines.push({
      label: t('services.chainCheckService.theVouchersTermsAreLockedAnd'),
      ok: object.owner.$kind === 'Immutable',
    });
  }
  return lines;
}

/**
 * The account's owner, read from its stored fields: `CreditAccount` starts with its own id, its
 * program's id, then `beneficiary`, 32 bytes each (`credit_account.move` in octap-core).
 */
async function accountOwner(client: SuiGrpcClient, accountId: string): Promise<string> {
  const { object } = await client.getObject({ objectId: accountId, include: { content: true } });
  return normalizeSuiAddress(toHex(object.content.slice(64, 96)));
}

/**
 * `CreditAccount`'s stored fields, in order (`credit_account.move` in octap-core). Its two tables
 * are stored as their id and size only.
 */
const Bucket = bcs.struct('Bucket', {
  expires_at_ms: bcs.u64(),
  amount: bcs.u64(),
  seq: bcs.u64(),
});
const TableHandle = bcs.struct('Table', { id: bcs.Address, size: bcs.u64() });
const CreditAccount = bcs.struct('CreditAccount', {
  id: bcs.Address,
  program_id: bcs.Address,
  beneficiary: bcs.Address,
  buckets: bcs.vector(Bucket),
  next_bucket_seq: bcs.u64(),
  non_expiring: bcs.u64(),
  redemptions: TableHandle,
  vouchers: TableHandle,
  lifetime_earned: bcs.u64(),
  lifetime_redeemed: bcs.u64(),
});

/**
 * The points the public record holds on the customer's account right now, read from the browser:
 * every bucket that hasn't reached its end date, plus the points given back that never expire. It
 * counts the way the chain's own `total_live` does. Throws when Sui can't be reached in time.
 */
export async function balanceOnChain(chain: ReceiptChain & { creditAccountId: string }) {
  const client = new SuiGrpcClient({ network: chain.network, baseUrl: FULL_NODES[chain.network] });
  return withTimeout(
    client
      .getObject({ objectId: chain.creditAccountId, include: { content: true } })
      .then(({ object }) => {
        const account = CreditAccount.parse(object.content);
        const now = BigInt(Date.now());
        const live = account.buckets
          .filter((bucket) => BigInt(bucket.expires_at_ms) > now)
          .reduce((sum, bucket) => sum + BigInt(bucket.amount), 0n);
        return Number(live + BigInt(account.non_expiring));
      }),
    TIMEOUT_MS,
  );
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}
