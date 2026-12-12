// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function Hero() {
  return (
    <section
      className="relative pt-16 pb-16 flex items-center"
      style={{
        background: 'linear-gradient(90deg, #FAF8FC 0%, #FDEFF7 100%)',
        minHeight: 'calc(100vh - 194px)',
      }}
    >
      <div className="hidden lg:block absolute inset-y-0 right-0 hero-bleed-layer">
        <img
          src="/hero-octap-app.png"
          alt={t('sections.hero.octapAppShowingPointsBalanceAnd')}
          className="hero-bleed-img absolute inset-0 w-full h-full"
          decoding="async"
          fetchPriority="high"
        />
      </div>
      <div className="max-w-320 mx-auto px-8 w-full">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 relative z-10">
            <h1 className="font-head text-4xl sm:text-5xl lg:text-6xl leading-[1.05] font-extrabold tracking-tight">
              {t('sections.hero.loyaltyPointsYourCustomersCan')}{' '}
              <span className="grad-text">{t('sections.hero.trust')}</span>
            </h1>
            <ul className="mt-7 space-y-2.5 text-base text-muted max-w-md">
              <li className="flex gap-2.5">
                <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
                {t('sections.hero.pointsVouchersRecordedOnAnImmutable')}
              </li>
              <li className="flex gap-2.5">
                <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
                {t('sections.hero.noCryptoWalletForCustomersSign')}
              </li>
              <li className="flex gap-2.5">
                <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
                {t('sections.hero.eachMerchantsProgramFullyIsolatedFrom')}
              </li>
              <li className="flex gap-2.5">
                <i className="ri-checkbox-circle-fill text-pink mt-0.5"></i>
                {t('sections.hero.typescriptSdkAndAnMcpServer')}
              </li>
            </ul>
            <p className="mt-6 text-base text-muted max-w-md leading-relaxed">
              {t('sections.hero.octapLetsBusinessesRunTheirOwn')}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a href="#how" className="btn-pill btn-primary text-sm px-7 py-3.5">
                {t('sections.hero.seeHowPointsWork')}
              </a>
              <a
                href="#developers"
                className="btn-pill btn-outline text-sm px-6 py-3.5 inline-flex items-center gap-1.5 group"
              >
                {t('sections.hero.exploreTheDeveloperSdk')}{' '}
                <i className="ri-arrow-right-line group-hover:translate-x-0.5 transition-transform"></i>
              </a>
            </div>
          </div>
          <div className="lg:col-span-6 lg:hidden relative">
            <img
              src="/hero-octap-app.png"
              alt={t('sections.hero.octapAppShowingPointsBalanceAnd')}
              className="w-full h-auto block"
              decoding="async"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
