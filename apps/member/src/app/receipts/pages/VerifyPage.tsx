import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { MagnifyingGlass } from 'phosphor-react';
import { Card, MemberShell } from '@/app/layout/MemberShell';
import { useChainReceipt } from '@/queries/receipts';
import { ReceiptFooter } from '../components/ReceiptFooter';
import { ReceiptProblemView, ReceiptSkeleton } from '../components/ReceiptStates';
import { TransactionReceiptView } from './TransactionReceiptPage';
import { VoucherReceiptView } from './VoucherReceiptPage';
import { t } from '@octap/shared/i18n';

/** A Sui transaction digest: 32 bytes in base58, as Sui explorers show it. */
const DIGEST = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/**
 * `/verify/:digest`: anyone holding the digest of an OctaP transaction (from a Sui explorer, a
 * receipt's technical details, or the shop) sees what it recorded, points or a voucher, and the
 * page checks it on Sui itself, as a shared receipt does. `/verify` alone asks for the digest.
 */
export default function VerifyPage() {
  const { digest = '' } = useParams();
  const valid = DIGEST.test(digest);
  const receipt = useChainReceipt(valid ? digest : '');
  return (
    <MemberShell width="receipt">
      {!valid ? (
        <>
          <DigestForm initial={digest} invalid={digest.length > 0} />
          <ReceiptFooter />
        </>
      ) : receipt.isPending ? (
        <ReceiptSkeleton />
      ) : receipt.isError ? (
        <>
          <ReceiptProblemView error={receipt.error} onRetry={() => void receipt.refetch()} />
          <DigestForm initial={digest} invalid={false} />
        </>
      ) : receipt.data.kind === 'VOUCHER' ? (
        <VoucherReceiptView receipt={receipt.data} digest={digest} />
      ) : (
        <TransactionReceiptView receipt={receipt.data} />
      )}
    </MemberShell>
  );
}

function DigestForm({ initial, invalid }: { initial: string; invalid: boolean }) {
  const navigate = useNavigate();
  const [value, setValue] = useState(initial);
  const trimmed = value.trim();
  const ok = DIGEST.test(trimmed);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ok) navigate(`/verify/${trimmed}`);
  };
  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <h1 className="text-lg font-semibold">{t('receipts.verifyPage.title')}</h1>
        <p className="text-sm text-base-content/70">{t('receipts.verifyPage.intro')}</p>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">{t('receipts.verifyPage.digestLabel')}</span>
          <input
            className="input w-full font-mono"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t('receipts.verifyPage.digestPlaceholder', {
              example: '4kq5QhsuXc7Z5bFeZsiTu6yMJNbGE9j6fQyXpEqV3wDn',
            })}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={invalid || (trimmed.length > 0 && !ok)}
          />
        </label>
        {(invalid || (trimmed.length > 0 && !ok)) && (
          <p className="text-sm text-error" role="alert">
            {t('receipts.verifyPage.notADigest')}
          </p>
        )}
        <button type="submit" className="btn btn-primary min-h-11 self-start" disabled={!ok}>
          <MagnifyingGlass size={18} aria-hidden /> {t('receipts.verifyPage.check')}
        </button>
      </form>
    </Card>
  );
}
