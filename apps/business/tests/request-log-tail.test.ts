import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { mergeTail, TAIL_KEEP } from '../../../packages/shared/src/request-log/tail.ts';

describe('mergeTail', () => {
  it('puts the newest call on top: Core answers oldest first', () => {
    assert.deepEqual(mergeTail(['b', 'a'], ['c', 'd']), ['d', 'c', 'b', 'a']);
  });

  it('keeps what is shown when a poll brings nothing new', () => {
    assert.deepEqual(mergeTail(['b', 'a'], []), ['b', 'a']);
  });

  it(`keeps at most ${TAIL_KEEP} rows, dropping the oldest`, () => {
    const shown = Array.from({ length: TAIL_KEEP }, (_, i) => TAIL_KEEP - i);
    const merged = mergeTail(shown, [TAIL_KEEP + 1, TAIL_KEEP + 2]);
    assert.equal(merged.length, TAIL_KEEP);
    assert.deepEqual(merged.slice(0, 3), [TAIL_KEEP + 2, TAIL_KEEP + 1, TAIL_KEEP]);
    assert.equal(merged.at(-1), 3);
  });

  it('does not change the rows it is given', () => {
    const shown = ['a'];
    const fresh = ['b', 'c'];
    mergeTail(shown, fresh);
    assert.deepEqual(shown, ['a']);
    assert.deepEqual(fresh, ['b', 'c']);
  });
});
