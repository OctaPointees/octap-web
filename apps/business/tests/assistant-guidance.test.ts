import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { MAX_SHOWING_CHARS, openPage, pageOf } from '../src/app/assistant/domain/openPage.ts';
import { fallbackFollowUps } from '../src/app/assistant/domain/followUps.ts';
import { CAMPAIGN_SUGGESTION, startersFor } from '../src/app/assistant/domain/starters.ts';
import {
  chartQuestions,
  drawnSeries,
  ownView,
  tableOf,
  viewsOf,
} from '../src/components/assistant/chartViews.ts';
import { hasFollowUps, readChart } from '../src/components/assistant/readers.ts';

const days = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ label: `${index + 1} Nov`, value: index }));
const chartOf = (value: unknown) => {
  const chart = readChart(value);
  assert.ok(chart);
  return chart;
};
const mixed = chartOf({
  type: 'mixed',
  title: 'Points per day',
  series: [
    { name: 'Earned', type: 'bar' },
    { name: 'Redeemed', type: 'line' },
  ],
  data: days(8).map(({ label }, index) => ({ label, values: [index, index * 10] })),
});

describe('chart views', () => {
  it('offers the views that fit, starting from the answer’s own', () => {
    const donut = chartOf({ type: 'donut', data: days(3) });
    const line = chartOf({ type: 'line', data: days(3) });
    assert.equal(ownView(mixed), 'mixed');
    for (const chart of [mixed, donut, line]) assert.ok(viewsOf(chart).includes(ownView(chart)));
    assert.ok(!viewsOf(donut).includes('line'));
    assert.ok(!viewsOf(line).includes('donut'));
    assert.ok(!viewsOf(line).includes('mixed'));
  });

  it('hides a series with its values, and keeps the others’ colors', () => {
    assert.ok(mixed.kind === 'series');
    const { series, data } = drawnSeries(mixed, 'mixed', new Set([0]));
    assert.deepEqual(series, [{ name: 'Redeemed', type: 'line', slot: 1 }]);
    assert.deepEqual(data[2], { label: '3 Nov', values: [20] });
    const bars = drawnSeries(mixed, 'bar', new Set()).series;
    assert.ok(bars.every(({ type }) => type === 'bar'));
  });

  it('turns into a table of what is shown', () => {
    assert.deepEqual(tableOf(mixed, new Set([1])).columns, ['', 'Earned']);
    assert.deepEqual(tableOf(mixed, new Set()).rows[1], ['2 Nov', 1, 10]);
  });

  it('offers other groupings only where they say something', () => {
    assert.ok(chartQuestions(mixed).every(({ question }) => question.includes('Points per day')));
    assert.equal(chartQuestions(mixed).length, 3);
    assert.deepEqual(chartQuestions(chartOf({ type: 'line', title: 'Short', data: days(3) })), []);
    assert.deepEqual(chartQuestions(chartOf({ type: 'line', data: days(9) })), []);
    assert.deepEqual(chartQuestions(chartOf({ type: 'donut', title: 'A', data: days(9) })), []);
  });
});

describe('what the assistant is told and offers', () => {
  it('names the page, sub-pages included, and no page it may not', () => {
    assert.equal(pageOf('/organizations/coffee'), 'dashboard');
    assert.equal(pageOf('/organizations/coffee/campaigns/42'), 'campaigns');
    assert.deepEqual(openPage('insights', null), { name: 'insights' });
    assert.deepEqual(openPage('insights', ' 1\n to 2 '), { name: 'insights', showing: '1 to 2' });
    assert.equal(openPage('insights', 'x'.repeat(999))?.showing?.length, MAX_SHOWING_CHARS);
    assert.equal(openPage('chat', null), undefined);
    assert.equal(openPage('toString', null), undefined);
  });

  it('helps a Developer on the request log and before the first earn (D-18)', () => {
    assert.ok(startersFor('request-log', false).includes('Why did this call fail?'));
    assert.ok(startersFor('request-log', true).includes('Why did this call fail?'));
    assert.ok(startersFor(null, false).includes('How do I send my first earn?'));
  });

  it('starts from business questions, for the page or else the role', () => {
    assert.notDeepEqual(startersFor(null, true), startersFor(null, false));
    assert.deepEqual(startersFor('dashboard', true), startersFor(null, true));
    assert.deepEqual(startersFor('insights', true), startersFor('insights', false));
    for (const page of [null, 'insights', 'vouchers', 'members', 'transactions', 'toString'])
      for (const question of startersFor(page, true)) {
        assert.doesNotMatch(question, /chart|graph|bar|donut|metric/i);
        assert.ok(question.endsWith('?'));
      }
  });

  it('always has questions to ask next, its own where the answer has none', () => {
    const block = (source: string) => ['Done.', '```octap-followups', source, '```'].join('\n');
    assert.ok(hasFollowUps(block('["Why?"]')));
    for (const answer of ['Done.', block('[]'), block('["Why?"'), block('[1]')])
      assert.ok(!hasFollowUps(answer));
    assert.equal(fallbackFollowUps([], []).length, 3);
    assert.ok(fallbackFollowUps(['rank_vouchers'], []).every((text) => /vouchers/.test(text)));
    const [first] = fallbackFollowUps(['top_members'], []);
    assert.ok(!fallbackFollowUps(['top_members'], [first.toUpperCase()]).includes(first));
  });
});

describe('Suggest with Assistant on Campaigns (W-9)', () => {
  it('asks for a campaign the Owner or a Business Developer can draft, from what the business did', () => {
    assert.match(CAMPAIGN_SUGGESTION(), /campaign/i);
    assert.match(CAMPAIGN_SUGGESTION(), /draft/i);
  });

  it('is also a starter on the Campaigns page, for both roles', () => {
    assert.ok(startersFor('campaigns', true).includes(CAMPAIGN_SUGGESTION()));
    assert.ok(startersFor('campaigns', false).includes(CAMPAIGN_SUGGESTION()));
  });
});
