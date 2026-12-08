import { SuiGrpcClient } from '@mysten/sui/grpc';
import { normalizeSuiAddress, toHex } from '@mysten/sui/utils';
import type { Receipt } from './receipts.service';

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
    label: "It's in the public record",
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
      label: 'You approved it from your own account',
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
      label: "The voucher's terms are locked and haven't changed",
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
