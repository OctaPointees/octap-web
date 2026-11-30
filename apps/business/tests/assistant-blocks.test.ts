import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { highlight } from '../src/components/assistant/highlight.ts';
import {
  isBlockLanguage,
  readChart,
  readFollowUps,
  readIds,
  readMembers,
  readStats,
  readTable,
} from '../src/components/assistant/readers.ts';

describe('assistant blocks (OCT-378 to OCT-381)', () => {
  it('knows its own languages only', () => {
    assert.ok(isBlockLanguage('octap-followups'));
    assert.ok(!isBlockLanguage('json'));
    assert.ok(!isBlockLanguage('octap-form'));
  });

  it('reads what earlier answers hold: stats, single charts, tables and members', () => {
    assert.deepEqual(readStats([{ label: 'Points', value: 1 }]), [{ label: 'Points', value: 1 }]);
    assert.equal(readStats([{ label: 'Points', value: NaN }]), null);
    assert.equal(readStats([]), null);
    const data = [{ label: 'Mon', value: 12 }];
    for (const type of ['line', 'bar', 'donut'])
      assert.deepEqual(readChart({ type, data }), { kind: 'single', type, title: undefined, data });
    assert.equal(readChart({ type: 'pie', data }), null);
    assert.equal(readChart({ type: 'bar', data: [{ label: 'Mon', value: '12' }] }), null);
    assert.deepEqual(readTable({ columns: ['A'], rows: [['x', 'extra'], [null]] }), {
      columns: ['A'],
      rows: [['x'], [null]],
    });
    assert.equal(readTable({ columns: ['A'], rows: [[{}]] }), null);
    assert.deepEqual(readMembers([{ id: '1', name: 'Lan' }]), [{ id: '1', name: 'Lan' }]);
    assert.equal(readMembers([{ id: 1, name: 'Lan' }]), null);
  });

  it('reads charts with a few series, and refuses ones it would draw wrong', () => {
    const chart = {
      type: 'mixed',
      series: [
        { name: 'Earned', type: 'bar' },
        { name: 'Redeemed', type: 'line' },
      ],
      data: [{ label: 'Mon', values: [120, 40] }],
    };
    assert.deepEqual(readChart(chart), {
      kind: 'series',
      title: undefined,
      series: chart.series,
      data: chart.data,
    });
    // Outside a mixed chart every series is the chart's own type.
    const bars = readChart({ ...chart, type: 'bar' });
    assert.ok(bars?.kind === 'series' && bars.series.every(({ type }) => type === 'bar'));
    assert.equal(readChart({ ...chart, data: [{ label: 'Mon', values: [120] }] }), null);
    assert.equal(readChart({ ...chart, type: 'donut' }), null);
    const four = ['a', 'b', 'c', 'd'].map((name) => ({ name, type: 'bar' }));
    assert.equal(readChart({ ...chart, series: four }), null);
    assert.equal(readChart({ type: 'mixed', data: [{ label: 'Mon', value: 1 }] }), null);
  });

  it('takes ids without details, each once', () => {
    assert.deepEqual(readIds(['a', 'b', 'a']), ['a', 'b']);
    assert.equal(readIds([{ id: 'a', title: 'made up' }]), null);
    assert.equal(readIds([' ']), null);
    assert.equal(readIds('a'), null);
  });

  it('takes a few short follow-up questions', () => {
    assert.deepEqual(readFollowUps([' One? ', 'Two?', 'Three?', 'Four?']), [
      'One?',
      'Two?',
      'Three?',
    ]);
    assert.equal(readFollowUps(['x'.repeat(161)]), null);
    assert.equal(readFollowUps([]), null);
  });

  it('colors code without losing any of it', () => {
    const samples: [string, string][] = [
      ['json', '{ "points": 12, "url": "https://x.test/a" }'],
      ['ts', "const a = 'x'; // note\nfetch(`https://x.test`); /* b\nc */"],
      ['bash', 'curl https://x.test/#top # comment'],
      ['', '<b>plain</b>'],
      ['ts', 'const open = "unfinished'],
    ];
    for (const [language, code] of samples) {
      const parts = highlight(code, language);
      assert.equal(parts.map(({ text }) => text).join(''), code);
    }
    const kinds = (code: string, language: string) =>
      highlight(code, language)
        .filter(({ kind }) => kind !== 'plain')
        .map(({ kind, text }) => `${kind}:${text}`);
    assert.deepEqual(kinds('const n = 1 // x', 'ts'), [
      'keyword:const',
      'number:1',
      'comment:// x',
    ]);
    assert.deepEqual(kinds('curl https://x.test # go', 'bash'), ['comment:# go']);
    assert.deepEqual(kinds('<b>1</b>', ''), []);
  });
});
