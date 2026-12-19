import { describe, expect, it } from 'vitest';

import { formatBirthDateGerman, isMinorBirthDate, isValidBicOrBlz, isValidIban, isValidIbanOrAccount, isValidSignatureDataUrl, maskIbanOrAccount, parseAdditionalDonation, validateBeitrittForm } from '@/lib/beitrittValidation';
import { BeitrittFormData } from '@/types/beitritt';

const VALID_SIGNATURE = `data:image/png;base64,${'A'.repeat(200)}`;
const REFERENCE_DATE = new Date(2026, 11, 18); // 18.12.2026

function createValidAdultForm(overrides: Partial<BeitrittFormData> = {}): BeitrittFormData {
  return {
    membershipType: 'foerdernd',
    lastName: 'Mustermann',
    firstName: 'Max',
    birthDate: '1990-05-15',
    street: 'Hauptstraße',
    houseNumber: '12a',
    postalCode: '93093',
    city: 'Donaustauf',
    email: 'max@example.de',
    phone: '09403 1234',
    guardianName: '',
    membershipPlaceDate: 'Donaustauf, 18.12.2026',
    membershipSignature: VALID_SIGNATURE,
    additionalDonation: '10,50',
    includeSepa: true,
    sepaAccountHolder: 'Max Mustermann',
    sepaBankName: 'Raiffeisenbank Oberpfalz Süd eG',
    sepaIbanOrAccount: 'DE51 7506 2026 0000 0186 78',
    sepaBicOrBlz: 'GENODEF1R01',
    sepaPlaceDate: 'Donaustauf, 18.12.2026',
    sepaSignature: VALID_SIGNATURE,
    sepaGuardianSignature: '',
    privacyAccepted: true,
    statutesAccepted: true,
    privacyPlaceDate: 'Donaustauf, 18.12.2026',
    privacySignature: VALID_SIGNATURE,
    sendCopyToApplicant: true,
    website: '',
    ...overrides,
  };
}

describe('beitrittValidation', () => {
  it('validates real German IBANs and rejects invalid checksums', () => {
    expect(isValidIban('DE51 7506 2026 0000 0186 78')).toBe(true);
    expect(isValidIban('DE52 7506 2026 0000 0186 78')).toBe(false);
    expect(isValidIbanOrAccount('12345678')).toBe(true);
    expect(isValidIbanOrAccount('12')).toBe(false);
  });

  it('validates BIC and BLZ values', () => {
    expect(isValidBicOrBlz('')).toBe(true);
    expect(isValidBicOrBlz('GENODEF1R01')).toBe(true);
    expect(isValidBicOrBlz('75062026')).toBe(true);
    expect(isValidBicOrBlz('INVALID')).toBe(false);
  });

  it('masks IBANs and account numbers safely', () => {
    expect(maskIbanOrAccount('DE51 7506 2026 0000 0186 78')).toBe('DE****************8678');
    expect(maskIbanOrAccount('1234567890')).toBe('******7890');
  });

  it('detects minors accurately', () => {
    expect(isMinorBirthDate('2008-12-19', REFERENCE_DATE)).toBe(true);
    expect(isMinorBirthDate('2008-12-18', REFERENCE_DATE)).toBe(false);
    expect(isMinorBirthDate('1990-01-01', REFERENCE_DATE)).toBe(false);
  });

  it('formats ISO birth dates in German format', () => {
    expect(formatBirthDateGerman('1990-05-15')).toBe('15.05.1990');
  });

  it('parses additional donations', () => {
    expect(parseAdditionalDonation('')).toBe(0);
    expect(parseAdditionalDonation('15')).toBe(15);
    expect(parseAdditionalDonation('12,50')).toBe(12.5);
    expect(parseAdditionalDonation('-5')).toBeNull();
    expect(parseAdditionalDonation('abc')).toBeNull();
  });

  it('validates signature data URLs', () => {
    expect(isValidSignatureDataUrl(VALID_SIGNATURE)).toBe(true);
    expect(isValidSignatureDataUrl('')).toBe(false);
    expect(isValidSignatureDataUrl('data:image/jpeg;base64,' + 'A'.repeat(200))).toBe(false);
  });

  it('accepts a valid adult membership form', () => {
    expect(validateBeitrittForm(createValidAdultForm(), REFERENCE_DATE)).toEqual({});
  });

  it('requires guardian name and SEPA guardian signature for minors with SEPA', () => {
    const errors = validateBeitrittForm(
      createValidAdultForm({
        membershipType: 'anwaerter',
        birthDate: '2012-03-01',
        includeSepa: true,
        guardianName: '',
        sepaGuardianSignature: '',
      }),
      REFERENCE_DATE,
    );
    expect(errors.guardianName).toBeDefined();
    expect(errors.sepaGuardianSignature).toBeDefined();
  });

  it('allows contribution-free youth membership without SEPA', () => {
    const errors = validateBeitrittForm(
      createValidAdultForm({
        membershipType: 'kinder',
        birthDate: '2018-04-02',
        guardianName: 'Erika Mustermann',
        includeSepa: false,
        sepaAccountHolder: '',
        sepaBankName: '',
        sepaIbanOrAccount: '',
        sepaSignature: '',
        sepaGuardianSignature: '',
      }),
      REFERENCE_DATE,
    );
    expect(errors).toEqual({});
  });
});
