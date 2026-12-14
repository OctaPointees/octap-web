import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { format } from 'date-fns';
import { parseDateRange } from '../../../packages/shared/src/utils/parseDateRange';

/** Monday 14 December 2026, 15:30, local time. */
const NOW = new Date(2026, 11, 14, 15, 30);
const day = (d: Date) => format(d, 'yyyy-MM-dd');
const read = (text: string, ahead = false) => {
  const range = parseDateRange(text, { now: NOW, ahead });
  return range && [day(range.from), day(range.to), range.fromTime ?? '', range.toTime ?? ''];
};

describe('parseDateRange', () => {
  const cases: [string, string, string][] = [
    ['13 Jan 2026 - 27 Jan 2026', '2026-01-13', '2026-01-27'],
    ['Dec 1 - Dec 13', '2026-12-01', '2026-12-13'],
    ['Dec 1 - 13', '2026-12-01', '2026-12-13'],
    ['1/1 đến 31/1', '2026-01-01', '2026-01-31'],
    ['27 Jan 2026 - 13 Jan 2026', '2026-01-13', '2026-01-27'],
    ['last 7 days', '2026-12-08', '2026-12-14'],
    ['last 30 days', '2026-11-15', '2026-12-14'],
    ['past 3 months', '2026-09-15', '2026-12-14'],
    ['this month', '2026-12-01', '2026-12-31'],
    ['last month', '2026-11-01', '2026-11-30'],
    ['Q1 2026', '2026-01-01', '2026-03-31'],
    ['quý 4 2025', '2025-10-01', '2025-12-31'],
    ['March', '2026-03-01', '2026-03-31'],
    ['Jan', '2026-01-01', '2026-01-31'],
    ['Jan - Mar 2026', '2026-01-01', '2026-03-31'],
    ['Nov - Jan', '2025-11-01', '2026-01-31'],
    ['1 Nov - 31 Jan', '2025-11-01', '2026-01-31'],
    ['Oct - Nov', '2026-10-01', '2026-11-30'],
    ['since 1 Dec 2026', '2026-12-01', '2026-12-14'],
    ['hôm nay', '2026-12-14', '2026-12-14'],
    ['30 ngày qua', '2026-11-15', '2026-12-14'],
    ['tháng này', '2026-12-01', '2026-12-31'],
    ['quý trước', '2026-07-01', '2026-09-30'],
    ['tháng 3 2026', '2026-03-01', '2026-03-31'],
    ['15 tháng 3', '2026-03-15', '2026-03-15'],
    ['từ 1/12', '2026-12-01', '2026-12-14'],
  ];
  for (const [text, from, to] of cases)
    it(`reads "${text}"`, () => {
      const got = read(text);
      assert.ok(got, `"${text}" was not read`);
      assert.deepEqual(got.slice(0, 2), [from, to]);
    });

  it('keeps a typed time as the start of a single day, leaving the end to the field', () => {
    assert.deepEqual(read('14 Dec 2026 09:00'), ['2026-12-14', '2026-12-14', '09:00', '']);
  });

  it('keeps both times of a typed range, even when the end comes first on one day', () => {
    // The field refuses it as ending before it starts; the parser reports what was typed.
    assert.deepEqual(read('13 Dec 2026 23:59 - 13 Dec 2026 00:00'), [
      '2026-12-13',
      '2026-12-13',
      '23:59',
      '00:00',
    ]);
  });

  it('plans ahead with `ahead`: a day without a year that has passed is next year', () => {
    assert.deepEqual(read('1 Dec', true)?.slice(0, 2), ['2027-12-01', '2027-12-01']);
    assert.deepEqual(read('20 Dec', true)?.slice(0, 2), ['2026-12-20', '2026-12-20']);
  });

  it('reads nothing it does not understand', () => {
    assert.equal(read('whenever'), null);
    assert.equal(read(''), null);
  });
});
