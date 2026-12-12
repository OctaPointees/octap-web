// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function Testimonials() {
  return (
    <section className="py-20">
      <div className="max-w-320 mx-auto px-8">
        <h2 className="font-head text-4xl font-extrabold tracking-tight text-center mb-3">
          {t('sections.testimonials.whatOurPartnersSay')}
        </h2>
        <p className="text-center text-muted mb-12">
          {t('sections.testimonials.fictionalQuotesForIllustrationVoicedBy')}
        </p>
        <div className="grid md:grid-cols-3 gap-6">
          <div className="step-card shadow-float-sm p-7">
            <div className="flex gap-1 text-amber mb-4">
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
            </div>
            <p className="text-sm leading-relaxed mb-6">
              {t('sections.testimonials.switchingOurLoyaltyProgramToOctap')}
            </p>
            <div className="font-head font-bold text-sm">{t('sections.testimonials.maiLinh')}</div>
            <div className="text-xs text-muted">
              {t('sections.testimonials.operationsLeadLotusMart')}
            </div>
          </div>
          <div className="step-card shadow-float-sm p-7 md:-translate-y-4">
            <div className="flex gap-1 text-amber mb-4">
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
            </div>
            <p className="text-sm leading-relaxed mb-6">
              {t('sections.testimonials.theMcpServerMeansOurSupport')}
            </p>
            <div className="font-head font-bold text-sm">{t('sections.testimonials.cAnh')}</div>
            <div className="text-xs text-muted">{t('sections.testimonials.founderPhCPh')}</div>
          </div>
          <div className="step-card shadow-float-sm p-7">
            <div className="flex gap-1 text-amber mb-4">
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
              <i className="ri-star-fill"></i>
            </div>
            <p className="text-sm leading-relaxed mb-6">
              {t('sections.testimonials.weWentFromALoyaltyProgram')}
            </p>
            <div className="font-head font-bold text-sm">{t('sections.testimonials.thanhH')}</div>
            <div className="text-xs text-muted">
              {t('sections.testimonials.marketingDirectorSIGN')}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
