// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import { useEffect, useRef, useState } from 'react';
import { fmt, t } from '@octap/shared/i18n';
import Code from './Code';
import { NumberTicker } from './motion';

const STEPS = ['earn', 'webhook', 'console', 'seal', 'verify'] as const;
type Step = (typeof STEPS)[number];

const u = (key: string) => t(`sections.flow.ui.${key}`);
const f = (key: string, values: Record<string, string> = {}) => t(`sections.flow.${key}`, values);

const EARN = [
  'const earn = await client.earnPoints({',
  '  organizationEndUserId: memberId,',
  '  purchaseAmount: 100000,',
  "  idempotencyKey: 'order-4821',",
  '});',
  '',
  "// { status: 'PENDING', estimatedPoints: 1000 }",
].join('\n');

const WEBHOOK = [
  'POST /webhooks/octap',
  'x-octap-event-type: credits.earn.confirmed',
  'x-octap-webhook-signature: t=1765670712,v1=9f3a…c21e',
  '',
  '{',
  '  "type": "credits.earn.confirmed",',
  '  "data": { "pointsAmount": 1000 }',
  '}',
].join('\n');

const VERIFY = [
  '$ npx @octap/verify bundle.json',
  '',
  '✓ MATCH — 6f1c…a92e, 2026-12-13T00:00:00.000Z → 2026-12-14T00:00:00.000Z',
  '  sealed on-chain at 2026-12-14T00:05:12.000Z',
  '  1520 ledger facts, 84 audit facts',
].join('\n');

function ConsoleStage() {
  const rows = [
    ['earn', 'ri-add-circle-line', '+1.000', 'today', 'wait'],
    ['claim', 'ri-coupon-3-line', '−15.000', 'yesterday', 'ok'],
    ['redeem', 'ri-shopping-bag-3-line', '−4.200', 'yesterday', 'ok'],
    ['earn', 'ri-add-circle-line', '+860', 'yesterday', 'ok'],
  ] as const;
  return (
    <div className="panel-flat overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
        <span className="text-sm font-medium">{u('transactions')}</span>
        <span className="flex h-7 w-44 items-center gap-1.5 rounded-md bg-[#f5f5f7] px-2.5 text-xs text-[var(--muted)]">
          <i className="ri-search-line" aria-hidden="true" />
          {u('search')}
        </span>
      </div>
      <ul>
        {rows.map(([kind, icon, amount, when, state], index) => (
          <li
            key={index}
            className={`flex items-center gap-3 border-b border-[var(--line)] px-4 py-2.5 last:border-0 ${index === 0 ? 'bg-[var(--tint)]' : ''}`}
          >
            <i className={`${icon} text-base text-[var(--purple)]`} aria-hidden="true" />
            <span className="flex-1 text-sm">{u(kind)}</span>
            <span className="w-20 text-xs text-[var(--muted)]">{u(when)}</span>
            <span className="w-24 text-right font-mono text-[13px] tabular-nums">{amount}</span>
            <span className="flex w-24 justify-end">
              <span className={`badge ${state === 'ok' ? 'badge-ok' : 'badge-wait'}`}>
                <i
                  className={state === 'ok' ? 'ri-shield-check-fill' : 'ri-time-line'}
                  aria-hidden="true"
                />
                {state === 'ok' ? u('verified') : u('verifying')}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SealStage() {
  return (
    <div className="panel-flat p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs text-[var(--muted)]">{u('sealedDay')}</div>
          <div className="heading mt-1 text-2xl">{u('sealedDate')}</div>
          <div className="mt-1 text-sm text-[var(--muted)]">
            {u('records')} · {u('sealedAt')}
          </div>
        </div>
        <span className="badge badge-ok">
          <i className="ri-shield-check-fill" aria-hidden="true" />
          {u('verified')}
        </span>
      </div>
      <ul className="mt-5 space-y-2 border-t border-[var(--line)] pt-4 text-sm">
        <li className="flex items-center gap-2">
          <i className="ri-google-fill text-[var(--muted)]" aria-hidden="true" />
          {u('driveCopy')}
          <i className="ri-check-line ml-auto text-[var(--ok)]" aria-hidden="true" />
        </li>
        <li className="flex items-center gap-2">
          <i className="ri-refresh-line text-[var(--muted)]" aria-hidden="true" />
          {u('dailyCheck')}
          <i className="ri-check-line ml-auto text-[var(--ok)]" aria-hidden="true" />
        </li>
      </ul>
      <span className="btn btn-quiet mt-5 h-9 px-3.5 text-sm">
        <i className="ri-download-2-line" aria-hidden="true" />
        {u('download')}
      </span>
    </div>
  );
}

function Stage({ step }: { step: Step }) {
  if (step === 'console') return <ConsoleStage />;
  if (step === 'seal') return <SealStage />;
  const source = step === 'earn' ? EARN : step === 'webhook' ? WEBHOOK : VERIFY;
  return (
    <div className="code-panel overflow-hidden">
      <Code source={source} numbers={step === 'earn'} />
    </div>
  );
}

const BALANCE = 24_860;
const EARNED = 1_000;

/** The member's side of the same earn: their card's balance moves once the earn is confirmed. */
function MemberCard({ confirmed }: { confirmed: boolean }) {
  return (
    <div className="member-card absolute -right-6 -bottom-14 z-10 w-64 rounded-2xl p-5 text-white">
      <div className="relative flex items-center justify-between">
        <span className="text-sm font-medium">{u('cardStore')}</span>
        <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-[#ffd27a]">
          <i className="ri-vip-crown-2-fill" aria-hidden="true" />
          {u('cardLevel')}
        </span>
      </div>
      <div className="relative mt-6 text-[11px] text-white/55">{u('cardBalance')}</div>
      <div className="relative mt-0.5 flex items-baseline gap-2">
        <span className="heading text-[1.75rem] leading-none">
          <NumberTicker value={confirmed ? BALANCE + EARNED : BALANCE} format={fmt.number} />
        </span>
        <span className="text-xs text-white/55">{u('points')}</span>
        {confirmed && (
          <span className="pop ml-auto rounded-full bg-[#a8e6c3]/15 px-2 py-0.5 font-mono text-[11px] text-[#a8e6c3]">
            +{fmt.number(EARNED)}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * One purchase through OctaP, told as you scroll: the steps on the left fill a vertical track, and
 * the pinned panel on the right shows what that step looks like.
 */
export default function Flow() {
  const [active, setActive] = useState(0);
  const [fill, setFill] = useState(0);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    list.querySelectorAll('[data-step]').forEach((el) => io.observe(el));
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = list.getBoundingClientRect();
      setFill(Math.min(1, Math.max(0, (window.innerHeight * 0.5 - rect.top) / rect.height)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const step = STEPS[active];
  return (
    <section id="how" className="border-t border-[var(--line)] py-28">
      <div className="mx-auto max-w-[76rem] px-6 lg:px-8">
        <div className="max-w-2xl" data-reveal>
          <p className="kicker">{f('kicker')}</p>
          <h2 className="heading mt-3 text-4xl sm:text-5xl">{f('title')}</h2>
          <p className="mt-5 text-lg text-[var(--muted)]">{f('lead')}</p>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <ol ref={listRef} className="relative">
            <span
              aria-hidden="true"
              className="absolute top-4 bottom-4 left-[15px] w-px bg-[var(--line)]"
            />
            <span
              aria-hidden="true"
              className="track-fill absolute top-4 left-[15px] w-px"
              style={{ height: `calc(${fill} * (100% - 2rem))` }}
            />
            {STEPS.map((id, index) => {
              const on = index <= active;
              return (
                <li
                  key={id}
                  data-step={index}
                  className="relative flex gap-6 pb-14 last:pb-0 lg:min-h-[46vh]"
                >
                  <span
                    className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border font-mono text-xs transition-all duration-500 ${
                      on
                        ? 'border-[var(--purple)] bg-[var(--purple)] text-white shadow-[0_0_0_6px_rgb(159_2_97/0.1)]'
                        : 'border-[var(--line)] bg-white text-[var(--muted)]'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <div
                    className={`pt-0.5 transition-opacity duration-500 ${index === active ? 'opacity-100' : 'lg:opacity-35'}`}
                  >
                    <p className="text-sm font-medium text-[var(--purple)]">
                      {f(`steps.${id}.label`)}
                    </p>
                    <h3 className="heading mt-1.5 text-2xl">{f(`steps.${id}.title`)}</h3>
                    <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[var(--muted)]">
                      {f(`steps.${id}.body`)}
                    </p>
                    <div className="mt-6 lg:hidden">
                      <Stage step={id} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="hidden lg:block">
            <div className="sticky top-28 pb-16">
              <figure className="panel beam relative p-2">
                <div className="flex items-center justify-between rounded-[10px] bg-[#f6f6f8] px-3.5 py-2.5 text-xs">
                  <span className="font-medium">{f(`steps.${step}.label`)}</span>
                  <span className="font-mono text-[var(--muted)]">
                    {f('stepOf', { n: String(active + 1), total: String(STEPS.length) })}
                  </span>
                </div>
                <div className="flex min-h-[17rem] flex-col justify-center p-3">
                  <div key={step} className="stage-enter">
                    <Stage step={step} />
                  </div>
                </div>
                <div className="flex h-14 items-center border-t border-[var(--line)] px-4 text-xs text-[var(--muted)]">
                  {f('sample')}
                </div>
                <MemberCard confirmed={active >= 1} />
              </figure>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
