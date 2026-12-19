export type MembershipType = 'foerdernd' | 'aktiv' | 'kinder' | 'anwaerter';

export interface MembershipTypeOption {
  value: MembershipType;
  label: string;
  hint: string;
  isContributionFree: boolean;
}

export const MEMBERSHIP_TYPE_OPTIONS: readonly MembershipTypeOption[] = [
  {
    value: 'foerdernd',
    label: 'Förderndes Mitglied',
    hint: '(nur Mitglied)',
    isContributionFree: false,
  },
  {
    value: 'aktiv',
    label: 'Aktives Mitglied',
    hint: '(18–65 Jahre)',
    isContributionFree: false,
  },
  {
    value: 'kinder',
    label: 'Kinder',
    hint: '(0–12 Jahre)',
    isContributionFree: true,
  },
  {
    value: 'anwaerter',
    label: 'Feuerwehranwärter',
    hint: '(12–18 Jahre)',
    isContributionFree: true,
  },
] as const;

export const ANNUAL_MEMBERSHIP_FEE_EUR = 15;
export const SEPA_CREDITOR_ID = 'DE09ZZZ00000360162';

export interface BeitrittFormData {
  membershipType: MembershipType;
  lastName: string;
  firstName: string;
  birthDate: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  email: string;
  phone: string;
  guardianName: string;
  membershipPlaceDate: string;
  membershipSignature: string;
  additionalDonation: string;
  includeSepa: boolean;
  sepaAccountHolder: string;
  sepaBankName: string;
  sepaIbanOrAccount: string;
  sepaBicOrBlz: string;
  sepaPlaceDate: string;
  sepaSignature: string;
  sepaGuardianSignature: string;
  privacyAccepted: boolean;
  statutesAccepted: boolean;
  privacyPlaceDate: string;
  privacySignature: string;
  sendCopyToApplicant: boolean;
  website?: string;
}

export type BeitrittFieldErrors = Partial<Record<keyof BeitrittFormData, string>>;

export interface BeitrittApiResponse {
  success: boolean;
  message: string;
  errors?: BeitrittFieldErrors;
}
