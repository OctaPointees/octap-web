import type {
  PublicReceiptsTransactionResponse,
  PublicReceiptsVoucherResponse,
} from '@octap/internal-sdk';

// The generated types widen `kind` to a string (the generator doesn't read `const`); Core sends
// exactly these two values, which is what lets a page tell the two receipts apart.
export type VoucherReceipt = Omit<PublicReceiptsVoucherResponse, 'kind'> & { kind: 'VOUCHER' };
export type TransactionReceipt = Omit<PublicReceiptsTransactionResponse, 'kind'> & {
  kind: 'TRANSACTION';
};
export type Receipt = VoucherReceipt | TransactionReceipt;

/** Why a receipt couldn't be shown, in the words the page uses. */
export type ReceiptProblem = 'not-found' | 'too-many' | 'unavailable';

export class ReceiptError extends Error {
  readonly problem: ReceiptProblem;

  constructor(problem: ReceiptProblem) {
    super(problem);
    this.problem = problem;
  }
}

const base = import.meta.env.VITE_CORE_API_URL ?? '';

/**
 * Receipts are public: no sign-in, and no cookie either. Core answers any origin with `*` and no
 * credentials, so a request that sent the console session would be refused by the browser.
 */
async function get<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new ReceiptError('unavailable');
  }
  if (response.status === 404) throw new ReceiptError('not-found');
  if (response.status === 429) throw new ReceiptError('too-many');
  if (!response.ok) throw new ReceiptError('unavailable');
  return (await response.json()) as T;
}

export const receiptsService = {
  voucher: (serial: string) =>
    get<VoucherReceipt>(`/v1/public/receipts/vouchers/${encodeURIComponent(serial)}`),
  transaction: (token: string) =>
    get<TransactionReceipt>(`/v1/public/receipts/transactions/${encodeURIComponent(token)}`),
  /** Either receipt, by the Sui digest that records it (`/verify/:digest`). */
  chain: (digest: string) =>
    get<Receipt>(`/v1/public/receipts/chain/${encodeURIComponent(digest)}`),
};
