import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import TransactionReceiptPage from './receipts/pages/TransactionReceiptPage';
import VerifyPage from './receipts/pages/VerifyPage';
import VoucherReceiptPage from './receipts/pages/VoucherReceiptPage';
import AccountPage from './portal/pages/AccountPage';
import HelpPage from './portal/pages/HelpPage';
import HomePage from './portal/pages/HomePage';
import { NotFound } from './portal/pages/NotFound';
import ShopPage from './portal/pages/ShopPage';
import SignInPage from './portal/pages/SignInPage';
import VoucherPage from './portal/pages/VoucherPage';
import VouchersPage from './portal/pages/VouchersPage';
import { usePortalSession } from './portal/session';

/**
 * OctaP for customers. Receipts open from shared links with no sign-in: `/r/:serial` for a
 * voucher, `/r/t/:token` for a points change, and `/verify/:digest` for either by its Sui
 * digest. Everything else is the member portal, which shows
 * the sign-in page in place until the customer signs in, then the page they asked for.
 */
export default function App() {
  return (
    <Routes>
      <Route path="/r/t/:token" element={<TransactionReceiptPage />} />
      <Route path="/r/:serial" element={<VoucherReceiptPage />} />
      <Route path="/verify" element={<VerifyPage />} />
      <Route path="/verify/:digest" element={<VerifyPage />} />
      <Route path="/" element={<SignedIn page={<HomePage />} />} />
      <Route path="/shops/:membershipId" element={<SignedIn page={<ShopPage />} />} />
      <Route path="/vouchers" element={<SignedIn page={<VouchersPage />} />} />
      <Route path="/vouchers/:serial" element={<SignedIn page={<VoucherPage />} />} />
      <Route path="/account" element={<SignedIn page={<AccountPage />} />} />
      <Route path="/help" element={<SignedIn page={<HelpPage />} />} />
      <Route path="*" element={<SignedIn page={<NotFound what="page" />} />} />
    </Routes>
  );
}

function SignedIn({ page }: { page: ReactNode }) {
  const { session } = usePortalSession();
  return session ? page : <SignInPage />;
}
