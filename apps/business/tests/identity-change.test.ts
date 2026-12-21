import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  EMPTY_IDENTITY_DRAFT,
  identityChange,
  identityRequestLines,
} from '../src/app/settings/domain/identityChange.ts';

const household = {
  organizationType: 'INDIVIDUAL_HOUSEHOLD' as const,
  legalName: null,
  taxId: null,
  representativeName: 'Nguyễn An',
};

describe('asking to change the legal details', () => {
  it('sends only what changed', () => {
    assert.deepEqual(
      identityChange(household, { ...EMPTY_IDENTITY_DRAFT, representativeName: 'Nguyễn An' }),
      { problem: 'Change at least one detail.' },
    );
    const company = { ...household, organizationType: 'COMPANY' as const, legalName: 'A Co' };
    assert.deepEqual(identityChange(company, { ...EMPTY_IDENTITY_DRAFT, legalName: ' B Co ' }), {
      payload: { legalName: 'B Co' },
      reverify: false,
    });
  });

  it('warns that a new representative or CCCD means verifying again', () => {
    const result = identityChange(household, {
      ...EMPTY_IDENTITY_DRAFT,
      nationalId: '001 203 004 567',
    });
    assert.deepEqual(result, { payload: { nationalId: '001203004567' }, reverify: true });
    assert.deepEqual(
      identityChange(household, { ...EMPTY_IDENTITY_DRAFT, representativeName: 'Trần Bình' }),
      { payload: { representativeName: 'Trần Bình' }, reverify: true },
    );
  });

  it('sets the type only when there is none yet, which also means verifying again', () => {
    const none = { ...household, organizationType: null };
    assert.deepEqual(
      identityChange(none, { ...EMPTY_IDENTITY_DRAFT, organizationType: 'COMPANY' }),
      {
        payload: { organizationType: 'COMPANY' },
        reverify: true,
      },
    );
    assert.ok(
      'problem' in
        identityChange(household, { ...EMPTY_IDENTITY_DRAFT, organizationType: 'COMPANY' }),
    );
  });

  it('refuses what Core would: a short CCCD, a CCCD for a company, a bad tax number', () => {
    assert.ok(
      'problem' in identityChange(household, { ...EMPTY_IDENTITY_DRAFT, nationalId: '12345' }),
    );
    const company = { ...household, organizationType: 'COMPANY' as const };
    assert.ok(
      'problem' in identityChange(company, { ...EMPTY_IDENTITY_DRAFT, nationalId: '001203004567' }),
    );
    assert.ok('problem' in identityChange(company, { ...EMPTY_IDENTITY_DRAFT, taxId: '!' }));
  });

  it('lists a stored request with the CCCD as its last four digits only', () => {
    assert.deepEqual(
      identityRequestLines(
        { representativeName: 'Trần Bình', nationalIdLast4: '4567' },
        (type) => type,
      ),
      ['Representative: Trần Bình', 'CCCD ending 4567'],
    );
  });
});
