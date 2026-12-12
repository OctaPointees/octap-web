// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';
export default function PartnerLogoWall() {
  return (
    <section id="partners" className="scroll-mt-20 py-20">
      <div className="max-w-320 mx-auto px-8">
        <h2 className="font-head text-4xl font-extrabold tracking-tight text-center">
          {t('sections.partnerLogoWall.examplePartners')}
        </h2>
        <p className="mt-3 text-center text-muted max-w-xl mx-auto">
          {t('sections.partnerLogoWall.fictionalExamplesForIllustrationAGlimpse')}
        </p>
      </div>
      <div className="mt-10 space-y-4">
        <div className="partner-row">
          <div className="partner-track dir-left py-2.5">
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-store-2-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.lotusMart')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.retail')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-cup-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.phCPh')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.caf')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-book-2-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.sIGNBooks')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.bookstore')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-restaurant-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.biNXanhSeafood')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.restaurant')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-heart-pulse-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.fitzoneStudio')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.fitness')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-sparkling-2-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.mCBeautyLab')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.beauty')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-cpu-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.techhubElectronics')}
                </div>
                <div className="text-xs text-muted">
                  {t('sections.partnerLogoWall.electronics')}
                </div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-shirt-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.oDIConcept')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.fashion')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-store-2-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.lotusMart')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.retail')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-cup-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.phCPh')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.caf')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-book-2-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.sIGNBooks')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.bookstore')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-restaurant-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.biNXanhSeafood')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.restaurant')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-heart-pulse-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.fitzoneStudio')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.fitness')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-sparkling-2-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.mCBeautyLab')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.beauty')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-cpu-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.techhubElectronics')}
                </div>
                <div className="text-xs text-muted">
                  {t('sections.partnerLogoWall.electronics')}
                </div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-shirt-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.oDIConcept')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.fashion')}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="partner-row">
          <div className="partner-track dir-right py-2.5">
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-cake-3-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.sunriseBakery')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.bakery')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-bike-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.vLoCycles')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.cycling')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-film-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.moonlightCinemas')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.cinema')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-capsule-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.greenleafPharmacy')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.pharmacy')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-flight-takeoff-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.oceanicTravelCo')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.travel')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-palette-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.pixelStudio')}
                </div>
                <div className="text-xs text-muted">
                  {t('sections.partnerLogoWall.designStudio')}
                </div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-restaurant-2-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.harvestTable')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.restaurant')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-cake-3-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.sunriseBakery')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.bakery')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-bike-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.vLoCycles')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.cycling')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-film-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.moonlightCinemas')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.cinema')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-capsule-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.greenleafPharmacy')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.pharmacy')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-flight-takeoff-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.oceanicTravelCo')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.travel')}</div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-palette-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.pixelStudio')}
                </div>
                <div className="text-xs text-muted">
                  {t('sections.partnerLogoWall.designStudio')}
                </div>
              </div>
            </div>
            <div className="partner-card">
              <div className="bg-purple size-12 rounded-full flex items-center justify-center text-white shrink-0">
                <i className="ri-restaurant-2-fill text-xl"></i>
              </div>
              <div>
                <div className="font-head font-bold text-sm">
                  {t('sections.partnerLogoWall.harvestTable')}
                </div>
                <div className="text-xs text-muted">{t('sections.partnerLogoWall.restaurant')}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
