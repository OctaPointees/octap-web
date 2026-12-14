// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { useState, type CSSProperties } from 'react';
import { DOCS_URL } from '../config';
import { t } from '@octap/shared/i18n';
import Code from './Code';
import { trackSpotlight } from './motion-hooks';

/** The same calls as the docs' quickstarts, so a developer can paste them. */
const SAMPLES = {
  server: [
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
  ],
  website: [
    "import { createOctapAuth } from '@octap/browser-sdk';",
    '',
    "const auth = createOctapAuth({ organizationId: 'your-organization-id' });",
    '',
    "auth.renderSignInButton(document.getElementById('sign-in'));",
    '',
    'auth.onAuthStateChanged((user) => {',
    '  if (user) showAccount(user.memberId);',
    '});',
    '',
    '// Send the token to your server, and verify it there.',
    'const token = await auth.getIdToken();',
  ],
  webhook: [
    "import { constructWebhookEvent } from '@octap/sdk';",
    '',
    "app.post('/webhooks/octap', async (req, res) => {",
    '  const event = constructWebhookEvent(',
    '    req.rawBody,',
    "    req.headers['x-octap-webhook-signature'],",
    '    secret,',
    '  );',
    '',
    "  if (event.type === 'credits.earn.confirmed') {",
    '    await creditCustomer(event.data.organizationEndUserId, event.data.pointsAmount);',
    '  }',
    '  res.status(200).end();',
    '});',
  ],
} as const;
type Tab = keyof typeof SAMPLES;
const TABS = Object.keys(SAMPLES) as Tab[];

/** Real public routes from Core's OpenAPI. */
const ROUTES = [
  ['POST', '/v1/credits/earn'],
  ['POST', '/v1/credits/redeem/reserve'],
  ['POST', '/v1/credits/redeem/finalize'],
  ['POST', '/v1/credits/transactions/{id}/reverse'],
  ['GET', '/v1/credits/members/{memberId}/balance'],
  ['POST', '/v1/rewards/vouchers/{id}/claim'],
  ['POST', '/v1/rewards/vouchers/use'],
  ['GET', '/v1/campaigns'],
  ['GET', '/v1/events'],
] as const;

const KEYS = { sandbox: 'octap_test_…', live: 'octap_live_…' } as const;
const POINTS = { sandbox: ['s1', 's2', 's3', 's4'], live: ['l1', 'l2', 'l3'] } as const;

/** Same code, two keys: the sandbox is the fastest way to a working integration. */
function SandboxToLive() {
  const x = (key: string) => t(`sections.developers.sandbox.${key}`);
  return (
    <div
      data-reveal
      className="mt-6 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
    >
      {(['sandbox', 'live'] as const).map((env, index) => (
        <div key={env} className={`contents`}>
          {index === 1 && (
            <div className="flex items-center justify-center gap-2 text-sm text-[var(--muted)] lg:flex-col">
              <span className="flex size-10 items-center justify-center rounded-full bg-[var(--ink)] text-white">
                <i className="ri-arrow-right-line rotate-90 lg:rotate-0" aria-hidden="true" />
              </span>
              <span className="max-w-[8rem] text-center text-xs">{x('switch')}</span>
            </div>
          )}
          <div
            onPointerMove={trackSpotlight}
            className={`panel-flat spotlight p-6 ${env === 'sandbox' ? 'sandbox-card' : ''}`}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="heading text-xl">{x(`${env}Label`)}</h3>
              <code className="rounded-md bg-[#f4f1f4] px-2 py-1 font-mono text-xs text-[var(--purple)]">
                {KEYS[env]}
              </code>
            </div>
            <ul className="mt-5 space-y-2.5 text-sm">
              {POINTS[env].map((id) => (
                <li key={id} className="flex gap-2.5">
                  <i className="ri-check-line mt-0.5 text-[var(--purple)]" aria-hidden="true" />
                  <span className="text-[var(--muted)]">{x(id)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Developers() {
  const [tab, setTab] = useState<Tab>('server');
  return (
    <section id="developers" className="py-28">
      <div className="mx-auto max-w-[76rem] px-6 lg:px-8">
        <div className="max-w-2xl" data-reveal>
          <p className="kicker">{t('sections.developers.kicker')}</p>
          <h2 className="heading mt-3 text-4xl sm:text-5xl">{t('sections.developers.title')}</h2>
          <p className="mt-5 text-lg text-[var(--muted)]">{t('sections.developers.lead')}</p>
        </div>

        <div className="mt-14 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div
            data-reveal
            style={{ '--d': '120ms' } as CSSProperties}
            className="code-panel overflow-hidden"
          >
            <div
              className="flex items-center gap-1 border-b border-white/10 px-2 pt-2"
              role="tablist"
            >
              {TABS.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`relative rounded-t-lg px-3.5 py-2.5 font-mono text-xs transition-colors ${
                    tab === id ? 'bg-white/[0.07] text-white' : 'text-white/50 hover:text-white/80'
                  }`}
                >
                  {t(`sections.developers.files.${id}`)}
                  <span className="ml-2 font-sans text-[11px] text-white/40">
                    {t(`sections.developers.tabs.${id}`)}
                  </span>
                  {tab === id && (
                    <span
                      className="absolute inset-x-3 -bottom-px h-px bg-[var(--bloom)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              ))}
            </div>
            <div key={tab} className="stage-enter min-h-[25rem]">
              <Code source={SAMPLES[tab].join('\n')} />
            </div>
          </div>

          <div data-reveal style={{ '--d': '220ms' } as CSSProperties} className="panel-flat p-6">
            <h3 className="text-sm font-medium">{t('sections.developers.api')}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
              {t('sections.developers.apiNote')}
            </p>
            <ul className="mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)] font-mono text-[12.5px]">
              {ROUTES.map(([method, path]) => (
                <li key={path} className="flex items-center gap-3 py-2">
                  <span
                    className={`w-11 shrink-0 text-[11px] font-medium ${method === 'GET' ? 'text-[var(--ok)]' : 'text-[var(--purple)]'}`}
                  >
                    {method}
                  </span>
                  <span className="truncate">{path}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-2">
              <a
                href={`${DOCS_URL}/get-started/backend-quickstart/`}
                className="btn btn-primary h-10 text-sm"
              >
                {t('sections.developers.quickstart')}
                <i className="ri-arrow-right-line" aria-hidden="true" />
              </a>
              <a href={`${DOCS_URL}/reference/node/client/`} className="btn btn-quiet h-10 text-sm">
                {t('sections.developers.reference')}
              </a>
            </div>
          </div>
        </div>
        <SandboxToLive />
      </div>
    </section>
  );
}
