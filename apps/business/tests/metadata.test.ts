import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  metadataFrom,
  metadataProblem,
  newRow,
  rowsFrom,
  sameMetadata,
  VOUCHER_HIDDEN_METADATA,
} from '../src/app/metadata/metadata';

describe("metadata: the store's own labels", () => {
  it('edits string labels and keeps what the editor does not show', () => {
    const saved = { useCase: 'POINTS', segment: 'gold', sku: ['A', 'B'] };
    const rows = rowsFrom(saved, VOUCHER_HIDDEN_METADATA);
    assert.deepEqual(
      rows.map(({ key, value }) => [key, value]),
      [['segment', 'gold']],
    );
    // Core replaces metadata whole: the hidden useCase and an API client's array go back as they were.
    assert.deepEqual(
      metadataFrom([newRow('segment', 'vip'), newRow('', '')], saved, VOUCHER_HIDDEN_METADATA),
      {
        useCase: 'POINTS',
        sku: ['A', 'B'],
        segment: 'vip',
      },
    );
    assert.deepEqual(metadataFrom([], { segment: 'gold' }), {});
  });

  it('refuses bad keys, a key twice, long values and more than 20 labels', () => {
    assert.equal(metadataProblem([newRow('segment', 'gold'), newRow('', '')]), null);
    assert.match(metadataProblem([newRow('has space', 'x')]) ?? '', /has space/);
    assert.match(metadataProblem([newRow('', 'orphan value')]) ?? '', /…/);
    assert.match(metadataProblem([newRow('a', '1'), newRow('a', '2')]) ?? '', /"a"/);
    assert.ok(metadataProblem([newRow('a', 'x'.repeat(501))]));
    assert.match(metadataProblem([newRow('constructor', 'x')]) ?? '', /constructor/);
    assert.ok(metadataProblem(Array.from({ length: 21 }, (_, i) => newRow(`k${i}`, 'x'))));
    assert.equal(metadataProblem(Array.from({ length: 20 }, (_, i) => newRow(`k${i}`, 'x'))), null);
  });

  it('compares labels whatever their order', () => {
    assert.ok(sameMetadata({ a: '1', b: '2' }, { b: '2', a: '1' }));
    assert.ok(!sameMetadata({ a: '1' }, { a: '2' }));
    assert.ok(sameMetadata(null, {}));
  });
});
