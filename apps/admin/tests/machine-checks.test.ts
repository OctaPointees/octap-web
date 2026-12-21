import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PlatformVerification } from '@octap/internal-sdk';
import {
  machineChecks,
  manualSteps,
  sameName,
  summarize,
} from '../src/app/features/dashboard/pages/verifications/machineChecks.ts';

const NOW = Date.parse('2026-12-21T10:00:00Z');

const attempt = {
  id: 'att-2',
  outcome: 'PASSED',
  reasons: [],
  idCard: {
    nationalIdLast4: '4821',
    fullName: 'NGUYỄN VĂN AN',
    dateOfBirth: '1990-04-12',
    expiryDate: '2035-04-12',
    sources: ['qr', 'mrz'],
    conflicts: [],
  },
  faceMatchScore: 0.52,
  liveScore: 0.93,
  createdAt: '2026-12-20T10:00:00Z',
};

const company = (over: Record<string, unknown> = {}) =>
  ({
    organizationId: 'org-1',
    organizationName: 'Phở Hà Nội',
    organizationSlug: 'pho-ha-noi',
    organizationStatus: 'PENDING',
    organizationType: 'COMPANY',
    legalName: 'CÔNG TY TNHH PHỞ HÀ NỘI',
    taxId: '0312345678',
    representativeName: 'Nguyễn Văn An',
    nationalIdLast4: '4821',
    verificationStatus: 'IN_REVIEW',
    claimConflict: null,
    applicantName: 'Nguyễn Văn An',
    applicantEmail: 'an@example.com',
    attempt,
    certificate: {
      status: 'ACCEPTED',
      taxId: '0312345678',
      representativeName: 'Nguyen Van An',
      nationalIdLast4: '4821',
      uploadedAt: '2026-12-20T10:00:00Z',
      reason: null,
      mimetype: 'application/pdf',
      fileExpiresAt: null,
      fileDeletedAt: null,
    },
    authorization: null,
    photos: ['front', 'back', 'frame-0'],
    actions: ['neutral'],
    photosExpireAt: null,
    attempts: 1,
    ...over,
  }) as unknown as PlatformVerification;

const state = (item: PlatformVerification, id: string) =>
  machineChecks(item, { now: NOW }).find((check) => check.id === id)?.state;

describe('the machine checks of an application', () => {
  it('compares names the way eKYC does, without diacritics or case', () => {
    assert.equal(sameName('NGUYỄN VĂN AN', 'Nguyen  van an'), true);
    assert.equal(sameName('Đặng Thị Bé', 'DANG THI BE'), true);
    assert.equal(sameName('Nguyễn Văn An', 'Nguyễn Văn Ân Hai'), false);
  });

  it('finds nothing against an application whose papers all agree', () => {
    const checks = machineChecks(company(), { now: NOW });
    assert.deepEqual(summarize(checks).verdict, 'clear');
    assert.equal(
      checks.every((check) => check.state === 'pass'),
      true,
    );
    assert.deepEqual(manualSteps(company()), ['photos', 'certificate', 'register']);
  });

  it('scores the face against the eKYC thresholds', () => {
    const at = (faceMatchScore: number | null) =>
      state(company({ attempt: { ...attempt, faceMatchScore } }), 'face');
    assert.equal(at(0.4), 'pass');
    assert.equal(at(0.34), 'warn');
    assert.equal(at(0.2), 'fail');
    assert.equal(at(null), 'unknown');
  });

  it('says what does not match, and that a clash blocks approval', () => {
    const item = company({
      taxId: '0399999999',
      claimConflict: 'TAX_ID',
      attempt: {
        ...attempt,
        liveScore: 0.41,
        idCard: { ...attempt.idCard, fullName: 'TRẦN VĂN BÌNH', expiryDate: '2025-01-01' },
      },
    });
    assert.equal(state(item, 'name'), 'fail');
    assert.equal(state(item, 'live'), 'fail');
    assert.equal(state(item, 'expiry'), 'fail');
    assert.equal(state(item, 'certTaxId'), 'fail');
    assert.equal(state(item, 'claim'), 'fail');
    assert.equal(summarize(machineChecks(item, { now: NOW })).verdict, 'against');
  });

  it('flags a CCCD read by OCR only, a minor, and repeated failed tries', () => {
    const item = company({
      attempt: {
        ...attempt,
        idCard: { ...attempt.idCard, sources: ['ocr'], dateOfBirth: '2010-01-01' },
      },
    });
    assert.equal(state(item, 'cardRead'), 'warn');
    assert.equal(state(item, 'age'), 'fail');
    const failed = { ...attempt, id: 'old', outcome: 'FAILED' };
    const tries = machineChecks(company(), {
      now: NOW,
      history: [attempt, { ...failed, id: 'a' }, { ...failed, id: 'b' }] as never,
    }).find((check) => check.id === 'tries');
    assert.equal(tries?.state, 'warn');
    assert.equal(tries?.values?.count, 2);
  });

  it("checks an authorized person's papers against what OCR read from the certificate", () => {
    const papers = (representatives: { fullName: string; nationalIdLast4: string | null }[]) =>
      company({
        representativeName: 'Lê Thị Hoa',
        authorization: {
          status: 'PENDING',
          representativeName: 'Lê Thị Hoa',
          representativeNationalIdLast4: '1234',
          sentAt: '2026-12-20T10:00:00Z',
          reason: null,
          files: [{ name: 'letter', mimetype: 'application/pdf' }],
          filesDeletedAt: null,
          authorizedPerson: { fullName: 'Nguyễn Văn An', nationalIdLast4: '4821' },
          certificateRead: {
            taxId: '0312345678',
            companyName: 'Công ty TNHH Phở Hà Nội',
            representatives,
          },
        },
        certificate: {
          ...company().certificate!,
          representativeName: 'Le Thi Hoa',
          nationalIdLast4: '1234',
        },
      });
    const listed = papers([{ fullName: 'LÊ THỊ HOA', nationalIdLast4: '1234' }]);
    assert.equal(state(listed, 'ocrRepresentative'), 'pass');
    assert.equal(state(listed, 'ocrCompany'), 'pass');
    assert.equal(state(listed, 'certCccd'), 'pass');
    // The sender is checked as themselves: no name check against the representative.
    assert.equal(state(listed, 'name'), undefined);
    assert.deepEqual(manualSteps(listed), ['photos', 'certificate', 'register', 'letter']);
    assert.equal(
      state(papers([{ fullName: 'PHẠM VĂN C', nationalIdLast4: null }]), 'ocrRepresentative'),
      'fail',
    );
  });

  it('warns when the CCCD or tax ID was on an application rejected before', () => {
    const prior = (matchedBy: string[][]) =>
      machineChecks(company(), {
        now: NOW,
        priorRejections: matchedBy.map((by) => ({ matchedBy: by })),
      }).find((check) => check.id === 'priorRejection');
    assert.equal(prior([])?.state, 'pass');
    assert.equal(prior([['TAX_ID']])?.found, 'priorTaxId');
    assert.equal(prior([['NATIONAL_ID'], ['TAX_ID']])?.found, 'priorBoth');
    assert.equal(prior([['NATIONAL_ID']])?.state, 'warn');
    // Not an application: nothing known, nothing shown.
    assert.equal(
      machineChecks(company(), { now: NOW }).some((check) => check.id === 'priorRejection'),
      false,
    );
  });
});
