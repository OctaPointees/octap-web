import { useQuery } from '@tanstack/react-query';
import { WAITING_REFRESH_MS } from '@octap/shared/evidence';
import { receiptsService, type Receipt } from '@/services/receipts.service';

/** Still being recorded somewhere: the page asks again until every step settles. */
export function isRecording(receipt: Receipt | undefined): boolean {
  if (!receipt) return false;
  const steps = receipt.kind === 'VOUCHER' ? receipt.steps : [receipt.step];
  return steps.some((step) => step.ledger?.status === 'PENDING');
}

export function useVoucherReceipt(serial: string) {
  return useQuery({
    queryKey: ['receipt', 'voucher', serial],
    queryFn: () => receiptsService.voucher(serial),
    refetchInterval: (query) => (isRecording(query.state.data) ? WAITING_REFRESH_MS : false),
  });
}

export function useTransactionReceipt(token: string) {
  return useQuery({
    queryKey: ['receipt', 'transaction', token],
    queryFn: () => receiptsService.transaction(token),
    refetchInterval: (query) => (isRecording(query.state.data) ? WAITING_REFRESH_MS : false),
  });
}

/** Either receipt, by the Sui digest that records it. */
export function useChainReceipt(digest: string) {
  return useQuery({
    queryKey: ['receipt', 'chain', digest],
    queryFn: () => receiptsService.chain(digest),
    enabled: digest.length > 0,
    refetchInterval: (query) => (isRecording(query.state.data) ? WAITING_REFRESH_MS : false),
  });
}
