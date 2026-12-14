// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { t } from '@octap/shared/i18n';

const PILLARS = [
  ['points', 'ri-coins-line'],
  ['vouchers', 'ri-coupon-3-line'],
  ['campaigns', 'ri-calendar-event-line'],
  ['levels', 'ri-vip-crown-2-line'],
] as const;

const EXTRAS = [
  ['portal', 'ri-user-heart-line'],
  ['team', 'ri-team-line'],
  ['webhooks', 'ri-send-plane-line'],
  ['sandbox', 'ri-flask-line'],
  ['exports', 'ri-download-2-line'],
  ['assistant', 'ri-chat-smile-3-line'],
] as const;

export default function Product() {
  return (
    <section id="product" className="py-24">
      <div className="max-w-320 mx-auto px-8">
        <div className="max-w-2xl">
          <h2 className="font-head text-4xl font-extrabold tracking-tight">
            {t('sections.product.title')}
          </h2>
          <p className="mt-4 text-lg text-muted">{t('sections.product.lead')}</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map(([id, icon]) => (
            <article key={id} className="step-card p-6">
              <span className="flex size-11 items-center justify-center rounded-field bg-tint text-purple">
                <i className={`${icon} text-xl`} aria-hidden="true" />
              </span>
              <h3 className="mt-5 font-head text-lg font-bold">
                {t(`sections.product.${id}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {t(`sections.product.${id}.body`)}
              </p>
            </article>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-box border border-line bg-surface px-6 py-4">
          <span className="text-xs font-bold uppercase tracking-wide text-muted">
            {t('sections.product.alsoIncluded')}
          </span>
          {EXTRAS.map(([id, icon]) => (
            <span key={id} className="inline-flex items-center gap-1.5 text-sm font-medium">
              <i className={`${icon} text-purple`} aria-hidden="true" />
              {t(`sections.product.extras.${id}`)}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
