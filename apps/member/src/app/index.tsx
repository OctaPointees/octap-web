import { Route, Routes } from 'react-router';
import { Card, MemberShell } from './layout/MemberShell';
import TransactionReceiptPage from './receipts/pages/TransactionReceiptPage';
import VoucherReceiptPage from './receipts/pages/VoucherReceiptPage';

/**
 * OctaP for customers. Receipts open from shared links with no sign-in: `/r/:serial` for a
 * voucher, `/r/t/:token` for a points change.
 */
export default function App() {
  return (
    <Routes>
      <Route path="/r/t/:token" element={<TransactionReceiptPage />} />
      <Route path="/r/:serial" element={<VoucherReceiptPage />} />
      <Route path="*" element={<NoReceipt />} />
    </Routes>
  );
}

function NoReceipt() {
  return (
    <MemberShell>
      <Card>
        <div className="flex flex-col gap-2 py-6 text-center">
          <p className="text-lg font-semibold">Open a receipt link</p>
          <p className="text-sm text-base-content/70">
            Receipts from shops that use OctaP open here from the link the shop sent you.
          </p>
        </div>
      </Card>
    </MemberShell>
  );
}
