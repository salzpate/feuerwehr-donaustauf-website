import { BeitrittFieldErrors, BeitrittFormData, MEMBERSHIP_TYPE_OPTIONS, MembershipType } from '@/types/beitritt';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const POSTAL_CODE_REGEX = /^\d{4,10}$/;
const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';
const MAX_SIGNATURE_BYTES = 250_000;
const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;
const VALID_MEMBERSHIP_TYPES = new Set<string>(MEMBERSHIP_TYPE_OPTIONS.map(option => option.value));

export function isValidMembershipType(value: unknown): value is MembershipType {
  return typeof value === 'string' && VALID_MEMBERSHIP_TYPES.has(value);
}

export function isContributionFreeMembership(type: MembershipType): boolean {
  const option = MEMBERSHIP_TYPE_OPTIONS.find(item => item.value === type);
  return option?.isContributionFree ?? false;
}

export function getMembershipLabel(type: MembershipType): string {
  const option = MEMBERSHIP_TYPE_OPTIONS.find(item => item.value === type);
  return option ? `${option.label} ${option.hint}` : type;
}

export function isMinorBirthDate(birthDate: string, referenceDate: Date = new Date()): boolean {
  if (!DATE_ISO_REGEX.test(birthDate)) return false;

  const [yearStr, monthStr, dayStr] = birthDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!isRealCalendarDate(year, month, day)) return false;

  let age = referenceDate.getFullYear() - year;
  const currentMonth = referenceDate.getMonth() + 1;
  const currentDay = referenceDate.getDate();

  if (currentMonth < month || (currentMonth === month && currentDay < day)) {
    age -= 1;
  }

  return age >= 0 && age < 18;
}

function isRealCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function formatBirthDateGerman(isoDate: string): string {
  if (!DATE_ISO_REGEX.test(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split('-');
  return `${day}.${month}.${year}`;
}

export function formatTodayPlaceDate(place = 'Donaustauf', date: Date = new Date()): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${place}, ${day}.${month}.${year}`;
}

export function normalizeIban(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase();
}

export function isValidIban(rawIban: string): boolean {
  const iban = normalizeIban(rawIban);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;

  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;

  for (const char of rearranged) {
    const code = char.charCodeAt(0);
    const digits = code >= 65 && code <= 90 ? String(code - 55) : char;
    for (const digit of digits) {
      remainder = (remainder * 10 + Number(digit)) % 97;
    }
  }

  return remainder === 1;
}

export function isValidIbanOrAccount(value: string): boolean {
  const compact = normalizeIban(value);
  if (/^[A-Z]{2}/.test(compact)) {
    return isValidIban(compact);
  }
  return /^\d{5,12}$/.test(compact);
}

export function isValidBicOrBlz(value: string): boolean {
  const compact = value.replace(/\s+/g, '').toUpperCase();
  if (!compact) return true;
  return /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(compact) || /^\d{8}$/.test(compact);
}

export function maskIbanOrAccount(value: string): string {
  const compact = normalizeIban(value);
  if (compact.length <= 6) return '****';
  const lastFour = compact.slice(-4);
  if (/^[A-Z]{2}/.test(compact)) {
    return `${compact.slice(0, 2)}${'*'.repeat(Math.max(4, compact.length - 6))}${lastFour}`;
  }
  return `${'*'.repeat(Math.max(4, compact.length - 4))}${lastFour}`;
}

export function isValidSignatureDataUrl(value: string): boolean {
  if (!value.startsWith(PNG_DATA_URL_PREFIX)) return false;
  const base64 = value.slice(PNG_DATA_URL_PREFIX.length);
  if (base64.length < 100) return false;
  if (!BASE64_REGEX.test(base64)) return false;
  const estimatedBytes = Math.floor((base64.length * 3) / 4);
  return estimatedBytes <= MAX_SIGNATURE_BYTES;
}

export function extractBase64FromDataUrl(dataUrl: string): string {
  return dataUrl.slice(PNG_DATA_URL_PREFIX.length);
}

export function parseAdditionalDonation(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100_000) return null;
  return parsed;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asRawString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function sanitizeBeitrittPayload(input: unknown): BeitrittFormData | null {
  if (!input || typeof input !== 'object') return null;
  const record = input as Record<string, unknown>;

  const membershipType = isValidMembershipType(record.membershipType) ? record.membershipType : 'foerdernd';
  const contributionFree = isContributionFreeMembership(membershipType);

  return {
    membershipType,
    lastName: asString(record.lastName),
    firstName: asString(record.firstName),
    birthDate: asString(record.birthDate),
    street: asString(record.street),
    houseNumber: asString(record.houseNumber),
    postalCode: asString(record.postalCode),
    city: asString(record.city),
    email: asString(record.email),
    phone: asString(record.phone),
    guardianName: asString(record.guardianName),
    membershipPlaceDate: asString(record.membershipPlaceDate),
    membershipSignature: asRawString(record.membershipSignature).trim(),
    additionalDonation: asString(record.additionalDonation),
    includeSepa: contributionFree ? Boolean(record.includeSepa) : true,
    sepaAccountHolder: asString(record.sepaAccountHolder),
    sepaBankName: asString(record.sepaBankName),
    sepaIbanOrAccount: asString(record.sepaIbanOrAccount),
    sepaBicOrBlz: asString(record.sepaBicOrBlz),
    sepaPlaceDate: asString(record.sepaPlaceDate),
    sepaSignature: asRawString(record.sepaSignature).trim(),
    sepaGuardianSignature: asRawString(record.sepaGuardianSignature).trim(),
    privacyAccepted: Boolean(record.privacyAccepted),
    statutesAccepted: Boolean(record.statutesAccepted),
    privacyPlaceDate: asString(record.privacyPlaceDate),
    privacySignature: asRawString(record.privacySignature).trim(),
    sendCopyToApplicant: Boolean(record.sendCopyToApplicant),
    website: asString(record.website),
  };
}

export function validateBeitrittForm(data: BeitrittFormData, referenceDate: Date = new Date()): BeitrittFieldErrors {
  const errors: BeitrittFieldErrors = {};

  if (!isValidMembershipType(data.membershipType)) {
    errors.membershipType = 'Bitte wählen Sie eine Mitgliedschaftsart aus.';
  }

  if (!data.lastName) {
    errors.lastName = 'Bitte geben Sie einen Nachnamen ein.';
  } else if (data.lastName.length > 100) {
    errors.lastName = 'Der Nachname darf maximal 100 Zeichen lang sein.';
  }

  if (!data.firstName) {
    errors.firstName = 'Bitte geben Sie einen Vornamen ein.';
  } else if (data.firstName.length > 100) {
    errors.firstName = 'Der Vorname darf maximal 100 Zeichen lang sein.';
  }

  let isMinor = false;
  if (!data.birthDate) {
    errors.birthDate = 'Bitte geben Sie ein Geburtsdatum ein.';
  } else if (!DATE_ISO_REGEX.test(data.birthDate)) {
    errors.birthDate = 'Bitte geben Sie ein gültiges Geburtsdatum ein.';
  } else {
    const [year, month, day] = data.birthDate.split('-').map(Number);
    const parsedDate = new Date(year, month - 1, day);
    if (!isRealCalendarDate(year, month, day) || parsedDate > referenceDate) {
      errors.birthDate = 'Bitte geben Sie ein gültiges Geburtsdatum in der Vergangenheit ein.';
    } else {
      isMinor = isMinorBirthDate(data.birthDate, referenceDate);
    }
  }

  if (isMinor && !data.guardianName) {
    errors.guardianName = 'Bei Minderjährigen bitte den Namen des/der Erziehungsberechtigten angeben.';
  } else if (data.guardianName.length > 150) {
    errors.guardianName = 'Der Name darf maximal 150 Zeichen lang sein.';
  }

  if (!data.street) {
    errors.street = 'Bitte geben Sie eine Straße ein.';
  } else if (data.street.length > 120) {
    errors.street = 'Die Straße darf maximal 120 Zeichen lang sein.';
  }

  if (!data.houseNumber) {
    errors.houseNumber = 'Bitte geben Sie eine Hausnummer ein.';
  } else if (data.houseNumber.length > 20) {
    errors.houseNumber = 'Die Hausnummer darf maximal 20 Zeichen lang sein.';
  }

  if (!data.postalCode) {
    errors.postalCode = 'Bitte geben Sie eine Postleitzahl ein.';
  } else if (!POSTAL_CODE_REGEX.test(data.postalCode)) {
    errors.postalCode = 'Bitte geben Sie eine gültige Postleitzahl ein.';
  }

  if (!data.city) {
    errors.city = 'Bitte geben Sie einen Ort ein.';
  } else if (data.city.length > 100) {
    errors.city = 'Der Ort darf maximal 100 Zeichen lang sein.';
  }

  if (!data.email) {
    errors.email = 'Bitte geben Sie eine E-Mail-Adresse ein.';
  } else if (!EMAIL_REGEX.test(data.email) || data.email.length > 150) {
    errors.email = 'Bitte geben Sie eine gültige E-Mail-Adresse ein.';
  }

  if (data.phone.length > 40) {
    errors.phone = 'Die Telefonnummer darf maximal 40 Zeichen lang sein.';
  }

  if (!data.membershipPlaceDate) {
    errors.membershipPlaceDate = 'Bitte geben Sie Ort und Datum an.';
  } else if (data.membershipPlaceDate.length > 100) {
    errors.membershipPlaceDate = 'Ort und Datum dürfen maximal 100 Zeichen lang sein.';
  }

  if (!isValidSignatureDataUrl(data.membershipSignature)) {
    errors.membershipSignature = 'Bitte unterschreiben Sie die Beitrittserklärung.';
  }

  const donation = parseAdditionalDonation(data.additionalDonation);
  if (donation === null) {
    errors.additionalDonation = 'Bitte geben Sie einen gültigen Betrag in Euro ein (z. B. 10 oder 15,50).';
  }

  const sepaRequired = !isContributionFreeMembership(data.membershipType) || data.includeSepa;
  if (sepaRequired) {
    if (!data.sepaAccountHolder) {
      errors.sepaAccountHolder = 'Bitte geben Sie den Namen des Kontoinhabers ein.';
    } else if (data.sepaAccountHolder.length > 150) {
      errors.sepaAccountHolder = 'Der Kontoinhaber darf maximal 150 Zeichen lang sein.';
    }

    if (!data.sepaBankName) {
      errors.sepaBankName = 'Bitte geben Sie das Geldinstitut ein.';
    } else if (data.sepaBankName.length > 150) {
      errors.sepaBankName = 'Das Geldinstitut darf maximal 150 Zeichen lang sein.';
    }

    if (!data.sepaIbanOrAccount) {
      errors.sepaIbanOrAccount = 'Bitte geben Sie eine IBAN oder Kontonummer ein.';
    } else if (!isValidIbanOrAccount(data.sepaIbanOrAccount)) {
      errors.sepaIbanOrAccount = 'Bitte geben Sie eine gültige IBAN (mit Prüfsumme) oder Kontonummer ein.';
    }

    if (data.sepaBicOrBlz && !isValidBicOrBlz(data.sepaBicOrBlz)) {
      errors.sepaBicOrBlz = 'Bitte geben Sie einen gültigen BIC oder eine 8-stellige Bankleitzahl ein.';
    }

    if (!data.sepaPlaceDate) {
      errors.sepaPlaceDate = 'Bitte geben Sie Ort und Datum für das SEPA-Mandat an.';
    } else if (data.sepaPlaceDate.length > 100) {
      errors.sepaPlaceDate = 'Ort und Datum dürfen maximal 100 Zeichen lang sein.';
    }

    if (!isValidSignatureDataUrl(data.sepaSignature)) {
      errors.sepaSignature = 'Bitte unterschreiben Sie das SEPA-Lastschriftmandat.';
    }

    if (isMinor && !isValidSignatureDataUrl(data.sepaGuardianSignature)) {
      errors.sepaGuardianSignature = 'Bei Minderjährigen ist die Unterschrift eines Erziehungsberechtigten erforderlich.';
    }
  }

  if (!data.statutesAccepted) {
    errors.statutesAccepted = 'Bitte erkennen Sie die Vereinssatzung an.';
  }

  if (!data.privacyAccepted) {
    errors.privacyAccepted = 'Bitte willigen Sie in die Datenschutzbestimmungen ein.';
  }

  if (!data.privacyPlaceDate) {
    errors.privacyPlaceDate = 'Bitte geben Sie Ort und Datum für die Datenschutzbestimmung an.';
  } else if (data.privacyPlaceDate.length > 100) {
    errors.privacyPlaceDate = 'Ort und Datum dürfen maximal 100 Zeichen lang sein.';
  }

  if (!isValidSignatureDataUrl(data.privacySignature)) {
    errors.privacySignature = 'Bitte unterschreiben Sie die Datenschutzbestimmung.';
  }

  return errors;
}
