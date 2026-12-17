import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { actionLabel } from '@octap/shared/audit-log';
import {
  filtersSummary,
  formatBytes,
  isActive,
  isTooLarge,
  statusOf,
  type ExportJob,
} from '../src/app/exports/domain/jobs.ts';

const job = (patch: Partial<ExportJob> = {}): ExportJob => ({
  id: 'j1',
  dataset: 'transactions',
  filters: { from: '2026-11-01T00:00:00.000Z', to: '2026-12-01T00:00:00.000Z' },
  status: 'READY',
  rows: 150000,
  sizeBytes: 12_345_678,
  filename: 'octap-transactions-2026-12-01.csv',
  error: null,
  requestedBy: { id: 'u1', name: 'Khanh' },
  createdAt: '2026-12-01T10:00:00.000Z',
  finishedAt: '2026-12-01T10:02:00.000Z',
  expiresAt: '2026-12-02T10:02:00.000Z',
  ...patch,
});

describe('isTooLarge', () => {
  it("recognizes Core's code for a file too large to stream, and nothing else", () => {
    assert.ok(isTooLarge({ status: 400, body: { error: 'EXPORT_TOO_LARGE', message: 'x' } }));
    assert.ok(!isTooLarge({ status: 400, body: { error: 'Bad Request' } }));
    assert.ok(!isTooLarge({ status: 400, body: null }));
    assert.ok(!isTooLarge(new Error('offline')));
    assert.ok(!isTooLarge(null));
  });
});

describe('statusOf and isActive', () => {
  it('reads a ready file past its expiry as expired, before Core sweeps it', () => {
    const now = Date.parse('2026-12-02T10:02:01.000Z');
    assert.equal(statusOf(job(), Date.parse('2026-12-02T09:00:00.000Z')), 'READY');
    assert.equal(statusOf(job(), now), 'EXPIRED');
    assert.equal(statusOf(job({ status: 'FAILED' }), now), 'FAILED');
  });

  it('polls only while a file is being written', () => {
    assert.ok(isActive(job({ status: 'QUEUED' })));
    assert.ok(isActive(job({ status: 'RUNNING' })));
    assert.ok(!isActive(job()));
    assert.ok(!isActive(job({ status: 'FAILED' })));
  });
});

describe('filtersSummary', () => {
  it('puts the dates and filters in words', () => {
    assert.equal(filtersSummary(job()), '1 Nov 2026 – 1 Dec 2026');
    assert.equal(
      filtersSummary(job({ filters: { ...job().filters, type: 'EARN', status: 'CONFIRMED' } })),
      '1 Nov 2026 – 1 Dec 2026 · Earn · Confirmed',
    );
    assert.equal(filtersSummary(job({ dataset: 'members', filters: {} })), 'Every member');
    assert.equal(
      filtersSummary(job({ dataset: 'audit-log', filters: { action: 'voucher.' } })),
      'Vouchers',
    );
    assert.equal(
      filtersSummary(job({ dataset: 'audit-log', filters: { action: 'voucher.activated' } })),
      actionLabel('voucher.activated'),
    );
  });
});

describe('formatBytes', () => {
  it('says how big a file is in a few characters', () => {
    assert.equal(formatBytes(null), '—');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(2048), '2.0 KB');
    assert.equal(formatBytes(12_345_678), '12 MB');
  });
});
