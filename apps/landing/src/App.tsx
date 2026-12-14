// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import SiteHeader from './sections/SiteHeader';
import Hero from './sections/Hero';
import Flow from './sections/Flow';
import Platform from './sections/Platform';
import Developers from './sections/Developers';
import ConsoleShowcase from './sections/ConsoleShowcase';
import Proof from './sections/Proof';
import GoLive from './sections/GoLive';
import Faq from './sections/Faq';
import FinalCta from './sections/FinalCta';
import SiteFooter from './sections/SiteFooter';
import { t } from '@octap/shared/i18n';
import { useReveal } from './sections/motion-hooks';
import { AmbientGrid } from './sections/motion';

export default function App() {
  useReveal();
  return (
    <div
      className="font-body antialiased relative isolate bg-white text-ink"
      style={{ overflowX: 'clip' }}
    >
      <a href="#main-content" className="skip-link">
        {t('common.app.skipToContent')}
      </a>
      <AmbientGrid />
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <Flow />
        <Platform />
        <Developers />
        <ConsoleShowcase />
        <Proof />
        <GoLive />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
