// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';

const FACTS = [
  ['sdk', 'ri-code-s-slash-line'],
  ['safe', 'ri-repeat-line'],
  ['webhooks', 'ri-send-plane-line'],
  ['logs', 'ri-list-check-3'],
] as const;

/** The same calls as the backend quickstart in the docs, so the sample runs as written. */
const SAMPLE = [
  "import { createOctaPointClient } from '@octap/sdk';",
  '',
  'const client = createOctaPointClient({',
  '  baseUrl: process.env.OCTAP_API_URL,',
  '  credentials: { apiKey: process.env.OCTAP_API_KEY },',
  '});',
  '',
  'const earn = await client.earnPoints({',
  '  organizationEndUserId: memberId,',
  '  purchaseAmount: 100000,',
  '  idempotencyKey: `order-${order.id}`,',
  '  receiptReference: order.id,',
  '});',
].join('\n');

export default function Developers() {
  return (
    <section id="developers" className="bg-surface py-24">
      <div className="max-w-320 mx-auto px-8">
        <div className="max-w-2xl">
          <h2 className="font-head text-4xl font-extrabold tracking-tight">
            {t('sections.developers.title')}
          </h2>
          <p className="mt-4 text-lg text-muted">{t('sections.developers.lead')}</p>
        </div>
        <div className="mt-12 grid items-start gap-8 lg:grid-cols-5">
          <div className="overflow-hidden rounded-box bg-[#1d1330] shadow-float-sm lg:col-span-3">
            <div className="border-b border-white/10 px-6 py-3 font-mono text-xs text-bloom">
              {t('sections.developers.codeCaption')}
            </div>
            <pre className="code-sample overflow-x-auto p-6 text-sm leading-relaxed text-[#e7defb]">
              <code>{SAMPLE}</code>
            </pre>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-1">
            {FACTS.map(([id, icon]) => (
              <div key={id} className="flex gap-4">
                <i className={`${icon} mt-0.5 text-xl text-purple`} aria-hidden="true" />
                <div>
                  <h3 className="font-head text-base font-bold">
                    {t(`sections.developers.${id}.title`)}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {t(`sections.developers.${id}.body`)}
                  </p>
                </div>
              </div>
            ))}
            <a
              href={`${DOCS_URL}/get-started/backend-quickstart/`}
              className="btn-pill btn-outline inline-flex w-fit items-center gap-1.5 border px-5 py-2.5 text-sm"
            >
              {t('sections.developers.quickstart')}
              <i className="ri-arrow-right-line" aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-5 rounded-box card-tint border border-line p-7 md:flex-row md:items-center md:justify-between">
          <div className="flex max-w-3xl gap-4">
            <i className="ri-robot-2-line mt-0.5 text-2xl text-purple" aria-hidden="true" />
            <div>
              <h3 className="font-head text-lg font-bold">{t('sections.developers.ai.title')}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                {t('sections.developers.ai.body')}
              </p>
            </div>
          </div>
          <a
            href={`${DOCS_URL}/business/use-octap-with-claude/`}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-purple hover:underline"
          >
            {t('sections.developers.ai.link')}
            <i className="ri-arrow-right-line" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
