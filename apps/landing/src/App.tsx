// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import SiteHeader from './sections/SiteHeader';
import Hero from './sections/Hero';
import Product from './sections/Product';
import HowItWorks from './sections/HowItWorks';
import Proof from './sections/Proof';
import Developers from './sections/Developers';
import Faq from './sections/Faq';
import FinalCta from './sections/FinalCta';
import SiteFooter from './sections/SiteFooter';
import { t } from '@octap/shared/i18n';

export default function App() {
  return (
    <div
      className="font-body antialiased relative bg-ground text-ink"
      style={{ overflowX: 'clip' }}
    >
      <a href="#main-content" className="skip-link">
        {t('common.app.skipToContent')}
      </a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <Product />
        <HowItWorks />
        <Proof />
        <Developers />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
