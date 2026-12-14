// Its text comes from the plain t(); the React Compiler would cache it and keep the old language
// after a switch, so this file opts out (the page is static, nothing to gain from memoizing).
'use no memo';

import type { CSSProperties } from 'react';
import { fmt, t } from '@octap/shared/i18n';
import { trackSpotlight } from './motion-hooks';

const p = (key: string, values: Record<string, string> = {}) =>
  t(`sections.platform.${key}`, values);

function Tile({
  id,
  className = '',
  delay = 0,
  children,
}: {
  id: string;
  className?: string;
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <article
      data-reveal
      onPointerMove={trackSpotlight}
      style={{ '--d': `${delay}ms` } as CSSProperties}
      className={`panel-flat spotlight flex flex-col overflow-hidden transition-colors ${className}`}
    >
      <div className="p-6 pb-0">
        <h3 className="heading text-xl">{p(`${id}.title`)}</h3>
        <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[var(--muted)]">
          {p(`${id}.body`)}
        </p>
      </div>
      <div className="mt-6 flex flex-1 items-end p-6 pt-0">{children}</div>
    </article>
  );
}

/** The program settings as the console shows them, with the budget as a plain bar. */
function PointsUi() {
  const used = 18_420_500 / 50_000_000;
  return (
    <div className="w-full rounded-xl border border-[var(--line)] bg-[#fcfcfd] p-5">
      <dl className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-xs text-[var(--muted)]">{p('points.pointValue')}</dt>
          <dd className="mt-1 font-medium">{p('points.pointValueValue')}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--muted)]">{p('points.earnRate')}</dt>
          <dd className="mt-1 font-medium">{p('points.earnRateValue')}</dd>
        </div>
      </dl>
      <div className="mt-5 border-t border-[var(--line)] pt-4">
        <div className="flex items-baseline justify-between text-xs">
          <span className="text-[var(--muted)]">{p('points.budget')}</span>
          <span className="font-mono tabular-nums">{fmt.percent(used)}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#efeff3]">
          <div
            className="fill-bar h-full origin-left rounded-full bg-gradient-to-r from-[var(--pink)] to-[var(--purple)]"
            style={{ width: `${used * 100}%` }}
          />
        </div>
        <div className="mt-2 text-xs text-[var(--muted)]">{p('points.budgetValue')}</div>
      </div>
    </div>
  );
}

/** Two vouchers as the console lists them. */
function VouchersUi() {
  const items = [
    ['denim', 'ri-price-tag-3-line'],
    ['tote', 'ri-gift-line'],
  ] as const;
  return (
    <ul className="w-full space-y-2.5">
      {items.map(([id, icon]) => (
        <li
          key={id}
          className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-white px-4 py-3"
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-[var(--tint)] text-[var(--purple)]">
            <i className={icon} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{p(`vouchers.${id}`)}</span>
            <span className="block text-xs text-[var(--muted)]">{p(`vouchers.${id}Meta`)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A week, with the boosted days lit. */
function CampaignsUi() {
  const days = p('campaigns.days').split(',');
  return (
    <div className="w-full">
      <div className="mb-2.5 flex items-center justify-between text-sm">
        <span className="font-medium">{p('campaigns.name')}</span>
        <span className="font-mono text-xs text-[var(--purple)]">{p('campaigns.boost')}</span>
      </div>
      <ol className="grid grid-cols-7 gap-1.5">
        {days.map((day, index) => {
          const on = index >= 5;
          return (
            <li
              key={day}
              style={on ? ({ '--d': `${600 + (index - 5) * 180}ms` } as CSSProperties) : undefined}
              className={`flex h-14 flex-col items-center justify-center rounded-lg text-xs ${
                on ? 'day-on bg-[var(--purple)] text-white' : 'bg-[#f4f4f7] text-[var(--muted)]'
              }`}
            >
              <span>{day}</span>
              {on && <span className="mt-0.5 font-mono text-[11px]">{p('campaigns.boost')}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The level ladder with the rule under each step. */
function LevelsUi() {
  const levels = [
    ['gold', 10_000, 'ri-vip-crown-2-fill text-[var(--amber)]'],
    ['silver', 2_000, 'ri-vip-crown-2-fill text-[#9aa0ab]'],
    ['member', 0, 'ri-user-3-line text-[var(--muted)]'],
  ] as const;
  return (
    <ol className="w-full divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-white">
      {levels.map(([id, points, icon]) => (
        <li key={id} className="flex items-center gap-3 px-4 py-2.5">
          <i className={icon} aria-hidden="true" />
          <span className="w-16 text-sm font-medium">{p(`levels.${id}`)}</span>
          <span className="text-xs text-[var(--muted)]">
            {points ? p('levels.from', { points: fmt.number(points) }) : p('levels.start')}
          </span>
        </li>
      ))}
    </ol>
  );
}

const MORE = [
  ['portal', 'ri-user-heart-line'],
  ['sandbox', 'ri-flask-line'],
  ['team', 'ri-team-line'],
  ['ai', 'ri-sparkling-2-line'],
] as const;

export default function Platform() {
  return (
    <section id="platform" className="border-t border-[var(--line)] bg-[#fafafb] py-28">
      <div className="mx-auto max-w-[76rem] px-6 lg:px-8">
        <div className="max-w-2xl" data-reveal>
          <p className="kicker">{p('kicker')}</p>
          <h2 className="heading mt-3 text-4xl sm:text-5xl">{p('title')}</h2>
          <p className="mt-5 text-lg text-[var(--muted)]">{p('lead')}</p>
        </div>
        <div className="mt-14 grid gap-4 lg:grid-cols-6">
          <Tile id="points" className="lg:col-span-4">
            <PointsUi />
          </Tile>
          <Tile id="vouchers" className="lg:col-span-2" delay={90}>
            <VouchersUi />
          </Tile>
          <Tile id="campaigns" className="lg:col-span-3" delay={150}>
            <CampaignsUi />
          </Tile>
          <Tile id="levels" className="lg:col-span-3" delay={240}>
            <LevelsUi />
          </Tile>
        </div>
        <dl
          data-reveal
          className="mt-12 grid gap-x-10 gap-y-8 border-t border-[var(--line)] pt-10 sm:grid-cols-2 lg:grid-cols-4"
        >
          {MORE.map(([id, icon]) => (
            <div key={id}>
              <dt className="flex items-center gap-2 text-[15px] font-medium">
                <i className={`${icon} text-[var(--purple)]`} aria-hidden="true" />
                {p(`more.${id}.title`)}
              </dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
                {p(`more.${id}.body`)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
