'use client';

import { ButtonLink } from '@salzpate/react-ui';
import Link from 'next/link';
import { ChangeEvent, FormEvent, JSX, useState } from 'react';

import { FfPageSection } from '@/components/FfPageSection';
import { SignaturePad } from '@/components/SignaturePad';
import { SnackBarTypes, useSnackBar } from '@/components/SnackBar/SnackBar';
import ArrowDownTraySvgIcon from '@/components/SvgIcons/ArrowDownTraySvgIcon';
import { formatTodayPlaceDate, isContributionFreeMembership, isMinorBirthDate, parseAdditionalDonation, validateBeitrittForm } from '@/lib/beitrittValidation';
import { cn } from '@/lib/cn';
import { ANNUAL_MEMBERSHIP_FEE_EUR, BeitrittApiResponse, BeitrittFieldErrors, BeitrittFormData, MEMBERSHIP_TYPE_OPTIONS, MembershipType, SEPA_CREDITOR_ID } from '@/types/beitritt';

interface BeitrittFormContentProps {
  backHref?: string;
  level?: 'h1' | 'h2' | 'h3';
}

type TextFieldKey = {
  [K in keyof BeitrittFormData]-?: NonNullable<BeitrittFormData[K]> extends string ? K : never;
}[keyof BeitrittFormData];

function getBerlinTodayPlaceDate(): string {
  const formatter = new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Europe/Berlin',
  });
  return `Donaustauf, ${formatter.format(new Date())}`;
}

function createInitialFormData(): BeitrittFormData {
  const defaultPlaceDate = typeof window === 'undefined' ? formatTodayPlaceDate('Donaustauf') : getBerlinTodayPlaceDate();

  return {
    membershipType: 'foerdernd',
    lastName: '',
    firstName: '',
    birthDate: '',
    street: '',
    houseNumber: '',
    postalCode: '',
    city: '',
    email: '',
    phone: '',
    guardianName: '',
    membershipPlaceDate: defaultPlaceDate,
    membershipSignature: '',
    additionalDonation: '',
    includeSepa: true,
    sepaAccountHolder: '',
    sepaBankName: '',
    sepaIbanOrAccount: '',
    sepaBicOrBlz: '',
    sepaPlaceDate: defaultPlaceDate,
    sepaSignature: '',
    sepaGuardianSignature: '',
    privacyAccepted: false,
    statutesAccepted: false,
    privacyPlaceDate: defaultPlaceDate,
    privacySignature: '',
    sendCopyToApplicant: true,
    website: '',
  };
}

const inputBaseClass =
  'mt-1 block w-full rounded-md border bg-white px-3 py-2 text-sm text-gray-900 shadow-xs transition-colors placeholder:text-gray-400 focus:border-red-600 focus:ring-1 focus:ring-red-600 focus:outline-none dark:bg-zinc-900 dark:text-gray-100 dark:placeholder:text-gray-500';
const inputValidClass = 'border-gray-300 dark:border-zinc-700';
const inputErrorClass = 'border-red-600 ring-1 ring-red-600';
const labelClass = 'block text-sm font-medium text-paragraph dark:text-paragraph-dark';
const sectionCardClass = 'rounded-lg border border-gray-200 bg-white p-5 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-950';
const sectionHeadingClass = 'mb-3 text-lg font-medium tracking-tight text-secondary uppercase sm:text-xl dark:text-secondary-dark';

function BeitrittFormContent({ backHref = '/feuerwehr/beitritt/', level = 'h1' }: Readonly<BeitrittFormContentProps>): JSX.Element {
  const [formData, setFormData] = useState<BeitrittFormData>(createInitialFormData);
  const [errors, setErrors] = useState<BeitrittFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const { openSnackbar } = useSnackBar();

  const contributionFree = isContributionFreeMembership(formData.membershipType);
  const isMinor = isMinorBirthDate(formData.birthDate);
  const showSepaFields = !contributionFree || formData.includeSepa;
  const parsedDonation = parseAdditionalDonation(formData.additionalDonation);
  const baseFee = contributionFree ? 0 : ANNUAL_MEMBERSHIP_FEE_EUR;
  const totalFee = baseFee + (parsedDonation ?? 0);

  const clearFieldError = (field: keyof BeitrittFormData): void => {
    setErrors(prev => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const updateField = <K extends keyof BeitrittFormData>(field: K, value: BeitrittFormData[K]): void => {
    setFormData(prev => ({ ...prev, [field]: value }));
    clearFieldError(field);
    setSubmitError(null);
  };

  const handleMembershipTypeChange = (type: MembershipType): void => {
    const nextContributionFree = isContributionFreeMembership(type);
    setFormData(prev => ({
      ...prev,
      membershipType: type,
      includeSepa: nextContributionFree ? prev.includeSepa && isContributionFreeMembership(prev.membershipType) : true,
    }));
    clearFieldError('membershipType');
    setSubmitError(null);
  };

  function handleTextChange(field: TextFieldKey): (event: ChangeEvent<HTMLInputElement>) => void {
    return event => {
      setFormData(prev => ({ ...prev, [field]: event.target.value }));
      clearFieldError(field);
      setSubmitError(null);
    };
  }

  const copyApplicantToAccountHolder = (): void => {
    const fullName = `${formData.lastName}, ${formData.firstName} `.trim();
    if (fullName) {
      updateField('sepaAccountHolder', fullName);
    }
  };

  const focusFirstError = (fieldErrors: BeitrittFieldErrors): void => {
    const firstKey = Object.keys(fieldErrors)[0];
    if (!firstKey) return;
    const element = document.getElementById(`beitritt-${firstKey}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (typeof element.focus === 'function') {
        element.focus({ preventScroll: true });
      }
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setSubmitError(null);

    const clientErrors = validateBeitrittForm(formData);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setSubmitError('Bitte prüfen Sie die markierten Pflichtfelder.');
      focusFirstError(clientErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch('https://verein.feuerwehr-donaustauf.de/beitritt.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const result = (await response.json()) as BeitrittApiResponse;

      if (!response.ok || !result.success) {
        if (result.errors) {
          setErrors(result.errors);
          focusFirstError(result.errors);
        }
        const message = result.message || 'Die Beitrittserklärung konnte leider nicht gesendet werden.';
        setSubmitError(message);
        openSnackbar(message, SnackBarTypes.error, 6000);
        return;
      }

      setSubmitSuccess(result.message);
      openSnackbar('Beitrittserklärung erfolgreich übermittelt!', SnackBarTypes.success, 6000);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      const fallbackMessage = 'Es ist ein Netzwerkfehler aufgetreten. Bitte versuchen Sie es erneut oder nutzen Sie die PDF-Beitrittserklärung.';
      setSubmitError(fallbackMessage);
      openSnackbar(fallbackMessage, SnackBarTypes.error, 6000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = (): void => {
    setFormData(createInitialFormData());
    setErrors({});
    setSubmitError(null);
    setSubmitSuccess(null);
  };

  if (submitSuccess) {
    return (
      <FfPageSection headline="Online-Beitrittserklärung" level={level} id="beitritt-online-formular">
        <div className="page-section pb-12">
          <div className="rounded-lg border border-green-300 bg-green-50 p-6 text-green-900 dark:border-green-800 dark:bg-green-950/50 dark:text-green-100" role="status">
            <h2 className="mb-2 text-xl font-semibold">Vielen Dank für Ihren Beitrittsantrag!</h2>
            <p className="mb-4">{submitSuccess}</p>
            <p className="mb-6 text-sm">
              Über die Aufnahme in den Verein entscheidet der Vorstand (bei der Jugendfeuerwehr ab 12 Jahren sowie dem aktiven Feuerwehrdienst ab 18 Jahren der Kommandant). Eintrittsdatum und Mitgliedsnummer werden durch den Verein
              vergeben. Bei Rückfragen erreichen Sie uns unter{' '}
              <a href="mailto:vorsitzender@feuerwehr-donaustauf.de" className="underline">
                vorsitzender@feuerwehr-donaustauf.de
              </a>
              .
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href={backHref} className="inline-flex items-center rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700">
                Zurück zur Übersicht
              </Link>
              <button
                type="button"
                onClick={handleResetForm}
                className="inline-flex cursor-pointer items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-gray-200 dark:hover:bg-zinc-800"
              >
                Weiteres Mitglied anmelden
              </button>
            </div>
          </div>
        </div>
      </FfPageSection>
    );
  }

  return (
    <FfPageSection headline="Online-Beitrittserklärung" level={level} id="beitritt-online-formular">
      <div className="page-section space-y-6 pb-12">
        <div className="space-y-3">
          <p className="font-semibold">Freiwillige Feuerwehr Donaustauf e.V. · Regensburger Str. 9 · 93093 Donaustauf</p>
          <p>
            Diese Online-Beitrittserklärung umfasst alle Inhalte der dreiseitigen PDF-Erklärung. Bitte füllen Sie alle Pflichtfelder (mit <span className="text-red-600 dark:text-red-400">*</span> markiert) aus. Mit Ihrer Unterschrift am
            Ende des Antrages erkennen Sie unsere{' '}
            <Link href="/verein/satzung/" className="text-link underline hover:text-red-800 dark:text-link-dark dark:hover:text-link-dark-hover">
              Satzung
            </Link>{' '}
            an. Hiermit erkläre ich meinen Beitritt zu dem Verein „Freiwillige Feuerwehr Donaustauf e.V.“.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <ButtonLink href="/assets/Beitrittserklaerung_FF_Donaustauf.pdf" target="_blank" className="inline-flex items-center">
              <span className="mr-2">
                <ArrowDownTraySvgIcon />
              </span>
              <span>Lieber als PDF ausdrucken</span>
            </ButtonLink>
            <Link href={backHref} className="text-sm text-link underline hover:text-red-800 dark:text-link-dark dark:hover:text-link-dark-hover">
              Zurück zu „Mitglied werden“
            </Link>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          {/* Honeypot gegen Spam-Bots */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="beitritt-website">Website</label>
            <input id="beitritt-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={formData.website ?? ''} onChange={handleTextChange('website')} />
          </div>

          {submitError && (
            <div className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200" role="alert">
              {submitError}
            </div>
          )}

          {/* Abschnitt 1: Beitrittserklärung */}
          <section className={sectionCardClass} aria-labelledby="section-mitgliedschaft">
            <h2 id="section-mitgliedschaft" className={sectionHeadingClass}>
              1. Beitrittserklärung
            </h2>

            <fieldset className="mb-6">
              <legend className={cn(labelClass, 'mb-3')}>
                Art der Mitgliedschaft
                <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                  *
                </span>
              </legend>
              <div id="beitritt-membershipType" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {MEMBERSHIP_TYPE_OPTIONS.map(option => {
                  const selected = formData.membershipType === option.value;
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors',
                        selected ? 'border-red-600 bg-red-50/70 dark:border-red-500 dark:bg-red-950/40' : 'border-gray-300 hover:border-gray-400 dark:border-zinc-700 dark:hover:border-zinc-500',
                      )}
                    >
                      <input type="radio" name="membershipType" value={option.value} checked={selected} onChange={() => handleMembershipTypeChange(option.value)} className="mt-1 h-4 w-4 accent-red-600" />
                      <span>
                        <span className="block text-sm font-semibold text-gray-900 dark:text-gray-100">{option.label}</span>
                        <span className="block text-xs text-gray-600 dark:text-gray-400">{option.hint}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {errors.membershipType && (
                <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
                  {errors.membershipType}
                </p>
              )}
              <p className="mt-3 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
                Jugendliche von 0–18 Jahren sind beitragsfrei. Über die Aufnahme in die Jugendfeuerwehr ab 12 Jahren sowie den aktiven Feuerwehrdienst ab 18 Jahren entscheidet der Kommandant der gemeindlichen Feuerwehr. Mitglied bei dem
                Feuerwehrverein kann jede juristische Person werden. Aktive Feuerwehrdienstleistende, die aus dem Dienst ausscheiden, werden passive Mitglieder. Fördernde Mitglieder unterstützen den Verein durch ihren Beitrag finanziell und
                ideell.
              </p>
            </fieldset>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="beitritt-lastName" className={labelClass}>
                  Name
                  <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="beitritt-lastName"
                  name="lastName"
                  type="text"
                  autoComplete="family-name"
                  required
                  value={formData.lastName}
                  onChange={handleTextChange('lastName')}
                  aria-invalid={Boolean(errors.lastName)}
                  aria-describedby={errors.lastName ? 'beitritt-lastName-error' : undefined}
                  className={cn(inputBaseClass, errors.lastName ? inputErrorClass : inputValidClass)}
                />
                {errors.lastName && (
                  <p id="beitritt-lastName-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.lastName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="beitritt-firstName" className={labelClass}>
                  Vorname
                  <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="beitritt-firstName"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  required
                  value={formData.firstName}
                  onChange={handleTextChange('firstName')}
                  aria-invalid={Boolean(errors.firstName)}
                  aria-describedby={errors.firstName ? 'beitritt-firstName-error' : undefined}
                  className={cn(inputBaseClass, errors.firstName ? inputErrorClass : inputValidClass)}
                />
                {errors.firstName && (
                  <p id="beitritt-firstName-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.firstName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="beitritt-birthDate" className={labelClass}>
                  Geburtsdatum
                  <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="beitritt-birthDate"
                  name="birthDate"
                  type="date"
                  autoComplete="bday"
                  required
                  value={formData.birthDate}
                  onChange={handleTextChange('birthDate')}
                  aria-invalid={Boolean(errors.birthDate)}
                  aria-describedby={errors.birthDate ? 'beitritt-birthDate-error' : undefined}
                  className={cn(inputBaseClass, errors.birthDate ? inputErrorClass : inputValidClass)}
                />
                {errors.birthDate && (
                  <p id="beitritt-birthDate-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.birthDate}
                  </p>
                )}
              </div>

              {isMinor && (
                <div>
                  <label htmlFor="beitritt-guardianName" className={labelClass}>
                    Name, Vorname Erziehungsberechtigte(r)
                    <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id="beitritt-guardianName"
                    name="guardianName"
                    type="text"
                    required
                    value={formData.guardianName}
                    onChange={handleTextChange('guardianName')}
                    aria-invalid={Boolean(errors.guardianName)}
                    aria-describedby={errors.guardianName ? 'beitritt-guardianName-error' : undefined}
                    placeholder="Bei Minderjährigen erforderlich"
                    className={cn(inputBaseClass, errors.guardianName ? inputErrorClass : inputValidClass)}
                  />
                  {errors.guardianName && (
                    <p id="beitritt-guardianName-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                      {errors.guardianName}
                    </p>
                  )}
                </div>
              )}
            </div>

            {isMinor && (
              <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
                Da die anzumeldende Person minderjährig ist, muss der Beitrittsantrag durch einen gesetzlichen Vertreter / Erziehungsberechtigten unterschrieben werden.
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="sm:col-span-3">
                <label htmlFor="beitritt-street" className={labelClass}>
                  Straße
                  <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="beitritt-street"
                  name="street"
                  type="text"
                  autoComplete="address-line1"
                  required
                  value={formData.street}
                  onChange={handleTextChange('street')}
                  aria-invalid={Boolean(errors.street)}
                  aria-describedby={errors.street ? 'beitritt-street-error' : undefined}
                  className={cn(inputBaseClass, errors.street ? inputErrorClass : inputValidClass)}
                />
                {errors.street && (
                  <p id="beitritt-street-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.street}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="beitritt-houseNumber" className={labelClass}>
                  Hausnr.
                  <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="beitritt-houseNumber"
                  name="houseNumber"
                  type="text"
                  required
                  value={formData.houseNumber}
                  onChange={handleTextChange('houseNumber')}
                  aria-invalid={Boolean(errors.houseNumber)}
                  aria-describedby={errors.houseNumber ? 'beitritt-houseNumber-error' : undefined}
                  className={cn(inputBaseClass, errors.houseNumber ? inputErrorClass : inputValidClass)}
                />
                {errors.houseNumber && (
                  <p id="beitritt-houseNumber-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.houseNumber}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label htmlFor="beitritt-postalCode" className={labelClass}>
                  Postleitzahl
                  <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="beitritt-postalCode"
                  name="postalCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  required
                  value={formData.postalCode}
                  onChange={handleTextChange('postalCode')}
                  aria-invalid={Boolean(errors.postalCode)}
                  aria-describedby={errors.postalCode ? 'beitritt-postalCode-error' : undefined}
                  className={cn(inputBaseClass, errors.postalCode ? inputErrorClass : inputValidClass)}
                />
                {errors.postalCode && (
                  <p id="beitritt-postalCode-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.postalCode}
                  </p>
                )}
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="beitritt-city" className={labelClass}>
                  Ort
                  <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="beitritt-city"
                  name="city"
                  type="text"
                  autoComplete="address-level2"
                  required
                  value={formData.city}
                  onChange={handleTextChange('city')}
                  aria-invalid={Boolean(errors.city)}
                  aria-describedby={errors.city ? 'beitritt-city-error' : undefined}
                  className={cn(inputBaseClass, errors.city ? inputErrorClass : inputValidClass)}
                />
                {errors.city && (
                  <p id="beitritt-city-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.city}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="beitritt-email" className={labelClass}>
                  E-Mail
                  <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="beitritt-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.email}
                  onChange={handleTextChange('email')}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'beitritt-email-error' : undefined}
                  className={cn(inputBaseClass, errors.email ? inputErrorClass : inputValidClass)}
                />
                {errors.email && (
                  <p id="beitritt-email-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="beitritt-phone" className={labelClass}>
                  Telefon
                </label>
                <input
                  id="beitritt-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={handleTextChange('phone')}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'beitritt-phone-error' : undefined}
                  className={cn(inputBaseClass, errors.phone ? inputErrorClass : inputValidClass)}
                />
                {errors.phone && (
                  <p id="beitritt-phone-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.phone}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 space-y-4 border-t border-gray-200 pt-5 dark:border-zinc-800">
              <div className="max-w-sm">
                <label htmlFor="beitritt-membershipPlaceDate" className={labelClass}>
                  Ort, Datum
                  <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="beitritt-membershipPlaceDate"
                  name="membershipPlaceDate"
                  type="text"
                  required
                  value={formData.membershipPlaceDate}
                  onChange={handleTextChange('membershipPlaceDate')}
                  aria-invalid={Boolean(errors.membershipPlaceDate)}
                  aria-describedby={errors.membershipPlaceDate ? 'beitritt-membershipPlaceDate-error' : undefined}
                  className={cn(inputBaseClass, errors.membershipPlaceDate ? inputErrorClass : inputValidClass)}
                />
                {errors.membershipPlaceDate && (
                  <p id="beitritt-membershipPlaceDate-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.membershipPlaceDate}
                  </p>
                )}
              </div>

              <SignaturePad
                id="beitritt-membershipSignature"
                label="Unterschrift des Neumitgliedes (bei Minderjährigen des Erziehungsberechtigten)"
                value={formData.membershipSignature}
                onChange={value => updateField('membershipSignature', value)}
                error={errors.membershipSignature}
                required
              />
            </div>
          </section>

          {/* Abschnitt 2: Beitrag */}
          <section className={sectionCardClass} aria-labelledby="section-beitrag">
            <h2 id="section-beitrag" className={sectionHeadingClass}>
              2. Beitrag
            </h2>
            <p className="mb-4 text-sm text-paragraph dark:text-paragraph-dark">
              {contributionFree ? (
                <>Für Kinder und Feuerwehranwärter (0–18 Jahre) ist die Mitgliedschaft beitragsfrei. Sie können den Verein aber gerne freiwillig mit einer jährlichen Spende unterstützen.</>
              ) : (
                <>
                  Der Mitgliedsbeitrag beträgt derzeit laut der Mitgliederversammlung vom 06.01.2002 <strong>{ANNUAL_MEMBERSHIP_FEE_EUR} Euro jährlich</strong>. Sie können aber gerne auch einen zusätzlichen Beitrag freiwillig zu Ihrem
                  Mitgliedsbeitrag leisten.
                </>
              )}
            </p>

            <div className="max-w-md">
              <label htmlFor="beitritt-additionalDonation" className={labelClass}>
                Ich möchte zusätzlich freiwillig jährlich spenden (Euro)
              </label>
              <div className="relative mt-1">
                <input
                  id="beitritt-additionalDonation"
                  name="additionalDonation"
                  type="text"
                  inputMode="decimal"
                  placeholder="z. B. 10,00"
                  value={formData.additionalDonation}
                  onChange={handleTextChange('additionalDonation')}
                  aria-invalid={Boolean(errors.additionalDonation)}
                  aria-describedby={errors.additionalDonation ? 'beitritt-additionalDonation-error' : undefined}
                  className={cn(inputBaseClass, 'mt-0 pr-12', errors.additionalDonation ? inputErrorClass : inputValidClass)}
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-gray-500 dark:text-gray-400">Euro</span>
              </div>
              {errors.additionalDonation && (
                <p id="beitritt-additionalDonation-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {errors.additionalDonation}
                </p>
              )}
            </div>

            <div className="mt-4 rounded-md bg-gray-50 px-4 py-3 text-sm text-gray-800 dark:bg-zinc-900 dark:text-gray-200">
              Voraussichtlicher Gesamtbetrag jährlich:{' '}
              <strong>
                {totalFee.toFixed(2).replace('.', ',')} €{contributionFree && totalFee === 0 ? ' (beitragsfrei)' : ''}
              </strong>
            </div>

            <p className="mt-3 text-xs text-gray-600 dark:text-gray-400">Diesen Beitrag kann ich jederzeit formlos widerrufen! Der Beitrag wird automatisch mit dem Mitgliedsbeitrag eingezogen.</p>
          </section>

          {/* Abschnitt 3: SEPA-Lastschriftmandat */}
          <section className={sectionCardClass} aria-labelledby="section-sepa">
            <h2 id="section-sepa" className={sectionHeadingClass}>
              3. SEPA-Lastschriftmandat
            </h2>

            {contributionFree && (
              <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-md border border-gray-300 bg-gray-50 p-3 text-sm dark:border-zinc-700 dark:bg-zinc-900">
                <input type="checkbox" checked={formData.includeSepa} onChange={event => updateField('includeSepa', event.target.checked)} className="mt-0.5 h-4 w-4 accent-red-600" />
                <span>SEPA-Lastschriftmandat jetzt angeben (optional, da Jugendliche von 0–18 Jahren beitragsfrei sind).</span>
              </label>
            )}

            {showSepaFields ? (
              <div className="space-y-4">
                <p className="text-sm text-paragraph dark:text-paragraph-dark">
                  Ich ermächtige hiermit die Freiwillige Feuerwehr Donaustauf e.V., den Mitgliedsbeitrag bis auf Widerruf im SEPA-Mandatsverfahren von meinem Konto abzubuchen. Die Höhe des Mitgliedsbeitrags beträgt derzeit mindestens 15
                  Euro pro Jahr und kann oben freiwillig erhöht werden. Der Einzug des oben genannten Jahresbeitrages erfolgt dabei jährlich.
                </p>

                <div className="rounded-md border-2 border-red-600 bg-red-50/50 px-4 py-3 text-sm dark:border-red-500 dark:bg-red-950/30">
                  <span className="font-medium text-gray-800 dark:text-gray-200">Unsere Gläubiger-ID:</span> <strong className="tracking-wide text-gray-900 dark:text-white">{SEPA_CREDITOR_ID}</strong>
                </div>

                <div className="space-y-1 text-xs text-gray-600 dark:text-gray-400">
                  <p>Hinweis: Ich kann/Wir können innerhalb von acht Wochen, beginnend mit dem Belastungsdatum, die Erstattung des belasteten Beitrags verlangen.</p>
                  <p className="font-semibold text-gray-800 dark:text-gray-200">Die Mandatsreferenz ist zugleich die Mitgliedsnummer der Freiwilligen Feuerwehr Donaustauf e.V.</p>
                  <p>Es gelten dabei die mit unserem Kreditinstitut vereinbarten Bedingungen.</p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <label htmlFor="beitritt-sepaAccountHolder" className={labelClass}>
                        Name, Vorname Kontoinhaber
                        <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                          *
                        </span>
                      </label>
                      {formData.firstName || formData.lastName ? (
                        <button type="button" onClick={copyApplicantToAccountHolder} className="cursor-pointer text-xs text-link underline hover:text-red-800 dark:text-link-dark dark:hover:text-link-dark-hover">
                          Vom Antrag übernehmen
                        </button>
                      ) : null}
                    </div>
                    <input
                      id="beitritt-sepaAccountHolder"
                      name="sepaAccountHolder"
                      type="text"
                      required={showSepaFields}
                      value={formData.sepaAccountHolder}
                      onChange={handleTextChange('sepaAccountHolder')}
                      aria-invalid={Boolean(errors.sepaAccountHolder)}
                      aria-describedby={errors.sepaAccountHolder ? 'beitritt-sepaAccountHolder-error' : undefined}
                      className={cn(inputBaseClass, errors.sepaAccountHolder ? inputErrorClass : inputValidClass)}
                    />
                    {errors.sepaAccountHolder && (
                      <p id="beitritt-sepaAccountHolder-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                        {errors.sepaAccountHolder}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="beitritt-sepaBankName" className={labelClass}>
                      Geldinstitut
                      <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="beitritt-sepaBankName"
                      name="sepaBankName"
                      type="text"
                      required={showSepaFields}
                      value={formData.sepaBankName}
                      onChange={handleTextChange('sepaBankName')}
                      aria-invalid={Boolean(errors.sepaBankName)}
                      aria-describedby={errors.sepaBankName ? 'beitritt-sepaBankName-error' : undefined}
                      className={cn(inputBaseClass, errors.sepaBankName ? inputErrorClass : inputValidClass)}
                    />
                    {errors.sepaBankName && (
                      <p id="beitritt-sepaBankName-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                        {errors.sepaBankName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="beitritt-sepaIbanOrAccount" className={labelClass}>
                      IBAN oder Kontonummer
                      <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="beitritt-sepaIbanOrAccount"
                      name="sepaIbanOrAccount"
                      type="text"
                      autoComplete="off"
                      required={showSepaFields}
                      placeholder="DE00 0000 0000 0000 0000 00"
                      value={formData.sepaIbanOrAccount}
                      onChange={handleTextChange('sepaIbanOrAccount')}
                      aria-invalid={Boolean(errors.sepaIbanOrAccount)}
                      aria-describedby={errors.sepaIbanOrAccount ? 'beitritt-sepaIbanOrAccount-error' : undefined}
                      className={cn(inputBaseClass, 'uppercase', errors.sepaIbanOrAccount ? inputErrorClass : inputValidClass)}
                    />
                    {errors.sepaIbanOrAccount && (
                      <p id="beitritt-sepaIbanOrAccount-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                        {errors.sepaIbanOrAccount}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="beitritt-sepaBicOrBlz" className={labelClass}>
                      BIC oder Bankleitzahl
                    </label>
                    <input
                      id="beitritt-sepaBicOrBlz"
                      name="sepaBicOrBlz"
                      type="text"
                      autoComplete="off"
                      value={formData.sepaBicOrBlz}
                      onChange={handleTextChange('sepaBicOrBlz')}
                      aria-invalid={Boolean(errors.sepaBicOrBlz)}
                      aria-describedby={errors.sepaBicOrBlz ? 'beitritt-sepaBicOrBlz-error' : undefined}
                      className={cn(inputBaseClass, 'uppercase', errors.sepaBicOrBlz ? inputErrorClass : inputValidClass)}
                    />
                    {errors.sepaBicOrBlz && (
                      <p id="beitritt-sepaBicOrBlz-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                        {errors.sepaBicOrBlz}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-4 border-t border-gray-200 pt-5 dark:border-zinc-800">
                  <div className="max-w-sm">
                    <label htmlFor="beitritt-sepaPlaceDate" className={labelClass}>
                      Ort, Datum
                      <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="beitritt-sepaPlaceDate"
                      name="sepaPlaceDate"
                      type="text"
                      required={showSepaFields}
                      value={formData.sepaPlaceDate}
                      onChange={handleTextChange('sepaPlaceDate')}
                      aria-invalid={Boolean(errors.sepaPlaceDate)}
                      aria-describedby={errors.sepaPlaceDate ? 'beitritt-sepaPlaceDate-error' : undefined}
                      className={cn(inputBaseClass, errors.sepaPlaceDate ? inputErrorClass : inputValidClass)}
                    />
                    {errors.sepaPlaceDate && (
                      <p id="beitritt-sepaPlaceDate-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                        {errors.sepaPlaceDate}
                      </p>
                    )}
                  </div>

                  <SignaturePad id="beitritt-sepaSignature" label="Unterschrift Kontoinhaber" value={formData.sepaSignature} onChange={value => updateField('sepaSignature', value)} error={errors.sepaSignature} required={showSepaFields} />

                  {isMinor && (
                    <SignaturePad
                      id="beitritt-sepaGuardianSignature"
                      label="Unterschrift Erziehungsberechtigter (bei Minderjährigen)"
                      value={formData.sepaGuardianSignature}
                      onChange={value => updateField('sepaGuardianSignature', value)}
                      error={errors.sepaGuardianSignature}
                      required
                    />
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-600 dark:text-gray-400">Für beitragsfreie Mitglieder (0–18 Jahre) ist derzeit kein SEPA-Lastschriftmandat erforderlich.</p>
            )}
          </section>

          {/* Abschnitt 4: Datenschutzbestimmung & Satzung § 15 */}
          <section className={sectionCardClass} aria-labelledby="section-datenschutz">
            <h2 id="section-datenschutz" className={sectionHeadingClass}>
              4. Datenschutzbestimmung &amp; Satzung
            </h2>

            <div className="space-y-3 text-sm leading-relaxed text-paragraph dark:text-paragraph-dark">
              <p>
                Ich willige (bzw. bei Minderjährigen als gesetzlicher Vertreter / Erziehungsberechtigter) ein, dass der oben genannte Verein als verantwortliche Stelle die in der Beitrittserklärung erhobenen personenbezogenen Daten wie
                Name, Vorname, Geburtsdatum, ggf. Name des/der Erziehungsberechtigten, Adresse, E-Mail-Adresse, Telefonnummer, Bankverbindung sowie die digitalen Unterschriften ausschließlich zum Zwecke der Antragsbearbeitung,
                Mitgliederverwaltung, des Beitragseinzuges und der Übermittlung von Vereinsinformationen durch den Verein und für alle in der Satzung genannten Zwecke verarbeitet und nutzt. Eine Übermittlung von Daten an übergeordnete
                Institutionen findet nur im Rahmen der in der Satzung festgelegten Zwecke statt. Diese Datenübermittlungen sind notwendig zum Zwecke des Vereins. Eine Datenübermittlung an sonstige Dritte findet nicht statt – ausgenommen
                technisch erforderliche Auftragsverarbeiter (z. B. Web- und Mail-Hosting) im Rahmen eines Vertrags zur Auftragsverarbeitung nach Art. 28 DSGVO. Eine Datennutzung für Werbezwecke findet ebenfalls nicht statt. Bei Beendigung
                der Mitgliedschaft werden die personenbezogenen Daten gelöscht, soweit sie nicht entsprechend der gesetzlichen Vorgaben aufbewahrt werden müssen. Jedes Mitglied hat im Rahmen der Vorgaben der Datenschutzgrundverordnung
                (DSGVO) und des Bundesdatenschutzgesetzes (BDSG) das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie auf Widerruf erteilter Einwilligungen mit Wirkung
                für die Zukunft.
              </p>

              <div className="rounded-md border border-gray-200 bg-gray-50 p-3.5 text-xs leading-relaxed text-gray-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-gray-300">
                <p className="mb-1.5 font-semibold text-gray-900 dark:text-gray-100">Hinweise zur digitalen Übermittlung und Speicherung</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>
                    <strong>Speicherung &amp; Zugriff:</strong> Ihre Angaben (einschließlich der digitalen Unterschriftsbilder, Ihres Einwilligungsstatus und des Eingangszeitpunkts) werden verschlüsselt an{' '}
                    <span className="font-mono">verein.feuerwehr-donaustauf.de</span> übermittelt, in einer Datenbank auf Servern unseres Hosting-Anbieters (Art. 28 DSGVO) gespeichert und in der internen Vereinsverwaltung ausschließlich von
                    befugten Personen bearbeitet (ggf. inkl. Datenübernahme per CSV-Export).
                  </li>
                  <li>
                    <strong>Rechtsgrundlagen:</strong> Die Verarbeitung zur Antragsbearbeitung und Durchführung der Mitgliedschaft erfolgt gemäß Art. 6 Abs. 1 lit. b DSGVO; freiwillige Angaben (z. B. Telefonnummer, Zusatzspende,
                    Bestätigungskopie) auf Grundlage Ihrer Einwilligung gemäß Art. 6 Abs. 1 lit. a DSGVO; gesetzliche Aufbewahrungspflichten nach Art. 6 Abs. 1 lit. c DSGVO.
                  </li>
                  <li>
                    <strong>Löschung aus der Antragsdatenbank:</strong> Online eingereichte Anträge werden nach Übernahme in die Mitgliederverwaltung bzw. unverzüglich nach Ablehnung oder Rücknahme des Antrags aus der Antragsdatenbank
                    gelöscht, sofern keine gesetzlichen Aufbewahrungspflichten (z. B. nach HGB/AO) entgegenstehen.
                  </li>
                  <li>
                    <strong>Optionale Bestätigungskopie per E-Mail:</strong> Sofern Sie eine Kopie anfordern, werden Ihre Angaben (mit maskierter IBAN) und die Unterschriftsbilder per E-Mail an die angegebene Adresse versandt. Bitte
                    beachten Sie, dass E-Mails auf dem Transportweg nicht durchgehend Ende-zu-Ende-verschlüsselt sein müssen.
                  </li>
                </ul>
              </div>

              <p className="text-xs text-gray-600 dark:text-gray-400">Beschwerdestelle ist das Bayerische Landesamt für Datenschutzaufsicht (BayLDA), Promenade 27, 91522 Ansbach.</p>
            </div>

            <details className="mt-4 rounded-md border border-gray-200 bg-gray-50 p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
              <summary className="cursor-pointer font-semibold text-gray-900 dark:text-gray-100">Satzung – § 15 Datenschutz (Seite 3 der Beitrittserklärung) anzeigen</summary>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-gray-700 dark:text-gray-300">
                <li>
                  Zur Erfüllung der Zwecke und Aufgaben des Vereins werden unter Beachtung der Vorgaben der EU-Datenschutz-Grundverordnung (DS-GVO) und des Bundesdatenschutzgesetzes (BDSG) personenbezogene Daten über persönliche und
                  sachliche Verhältnisse der Mitglieder im Verein verarbeitet.
                </li>
                <li>
                  Datenschutzrechtliche Einwände sind schriftlich per Brief oder per E-Mail an den ersten Vorsitzenden des Vereins zu richten: Freiwillige Feuerwehr Donaustauf e.V., Regensburger Str. 9, 93093 Donaustauf, E-Mail:{' '}
                  <a href="mailto:vorsitzender@feuerwehr-donaustauf.de" className="underline">
                    vorsitzender@feuerwehr-donaustauf.de
                  </a>
                  .
                </li>
                <li>
                  Jedes Mitglied hat das Recht auf: Auskunft über seine gesamten gespeicherten Daten, Berichtigung seiner gespeicherten Daten im Falle der Unrichtigkeit, Sperrung seiner Daten und Löschung seiner Daten. Ein entsprechendes
                  Verlangen bezüglich der gespeicherten Daten ist schriftlich entsprechend obiger Nr. 2 an den Vorsitzenden zu richten.
                </li>
                <li>
                  Der Verein verarbeitet und nutzt personenbezogene Daten seiner Mitglieder zur Erfüllung der gemäß dieser Satzung zulässigen Zwecke und Aufgaben. Solche Zwecke und Aufgaben sind insbesondere die Beitragsabrechnung und der
                  notwendige Schriftverkehr mit dem Mitglied (z.B. Einladungen zu Vereinsaktivitäten, Spendengesuche oder sonstige wichtige Informationen im Rahmen des Auftrags des Vereins).
                </li>
                <li>
                  Hierbei werden insbesondere folgende Daten erhoben: Name, Vorname; Anschrift; Bankverbindung (für den Lastschrifteinzug); Telefonnummern (Festnetz und/oder Mobil und/oder Fax) sowie E-Mail-Adresse; Geschlecht,
                  Geburtsdatum, Eintrittsdatum; Namen und Vornamen von Erziehungsberechtigten bei Minderjährigen; Erhaltene Auszeichnungen und Ehrungen; Besitznachweise von Vereinseigentum (z.B. Vereinsuniform).
                </li>
                <li>
                  Nach der zum Zeitpunkt des Beschlusses über diese Satzung gültigen Fassung des § 38 BDSG benötigt der Verein keinen Datenschutzbeauftragten, da weniger als 20 Personen ständigen Zugriff auf personenbezogene Daten haben.
                  Ansprechpartner für Korrekturen, Auskünfte, Löschgesuche und Beschwerden ist der Vorsitzende.
                </li>
                <li>
                  Der Verein stellt seinen Mitgliedern die gesetzlichen Informationen zur Verarbeitung ihrer personenbezogenen Daten (Verarbeitungsverzeichnis) unter www.feuerwehr-donaustauf.de oder nach schriftlicher Anforderung
                  entsprechend obiger Nr. 2 unmittelbar zur Verfügung.
                </li>
              </ol>
            </details>

            <div className="mt-5 space-y-3">
              <div>
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <input
                    id="beitritt-statutesAccepted"
                    type="checkbox"
                    checked={formData.statutesAccepted}
                    onChange={event => updateField('statutesAccepted', event.target.checked)}
                    aria-invalid={Boolean(errors.statutesAccepted)}
                    aria-describedby={errors.statutesAccepted ? 'beitritt-statutesAccepted-error' : undefined}
                    className="mt-0.5 h-4 w-4 accent-red-600"
                  />
                  <span>
                    Ich erkenne die{' '}
                    <Link href="/verein/satzung/" target="_blank" className="text-link underline hover:text-red-800 dark:text-link-dark dark:hover:text-link-dark-hover">
                      Satzung der Freiwilligen Feuerwehr Donaustauf e.V.
                    </Link>{' '}
                    an.
                    <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                      *
                    </span>
                  </span>
                </label>
                {errors.statutesAccepted && (
                  <p id="beitritt-statutesAccepted-error" role="alert" className="mt-1 ml-7 text-sm text-red-600 dark:text-red-400">
                    {errors.statutesAccepted}
                  </p>
                )}
              </div>

              <div>
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <input
                    id="beitritt-privacyAccepted"
                    type="checkbox"
                    checked={formData.privacyAccepted}
                    onChange={event => updateField('privacyAccepted', event.target.checked)}
                    aria-invalid={Boolean(errors.privacyAccepted)}
                    aria-describedby={errors.privacyAccepted ? 'beitritt-privacyAccepted-error' : undefined}
                    className="mt-0.5 h-4 w-4 accent-red-600"
                  />
                  <span>
                    Ich willige in die oben genannte Datenschutzbestimmung sowie die Verarbeitung meiner Daten zum Zweck der Antragsbearbeitung ein (siehe auch{' '}
                    <Link href="/datenschutz/" target="_blank" className="text-link underline hover:text-red-800 dark:text-link-dark dark:hover:text-link-dark-hover">
                      Datenschutzerklärung
                    </Link>
                    ).
                    <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                      *
                    </span>
                  </span>
                </label>
                {errors.privacyAccepted && (
                  <p id="beitritt-privacyAccepted-error" role="alert" className="mt-1 ml-7 text-sm text-red-600 dark:text-red-400">
                    {errors.privacyAccepted}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 space-y-4 border-t border-gray-200 pt-5 dark:border-zinc-800">
              <div className="max-w-sm">
                <label htmlFor="beitritt-privacyPlaceDate" className={labelClass}>
                  Ort, Datum
                  <span className="ml-1 text-red-600 dark:text-red-400" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="beitritt-privacyPlaceDate"
                  name="privacyPlaceDate"
                  type="text"
                  required
                  value={formData.privacyPlaceDate}
                  onChange={handleTextChange('privacyPlaceDate')}
                  aria-invalid={Boolean(errors.privacyPlaceDate)}
                  aria-describedby={errors.privacyPlaceDate ? 'beitritt-privacyPlaceDate-error' : undefined}
                  className={cn(inputBaseClass, errors.privacyPlaceDate ? inputErrorClass : inputValidClass)}
                />
                {errors.privacyPlaceDate && (
                  <p id="beitritt-privacyPlaceDate-error" role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
                    {errors.privacyPlaceDate}
                  </p>
                )}
              </div>

              <SignaturePad
                id="beitritt-privacySignature"
                label="Unterschrift des Mitglieds / gesetzlichen Vertreters"
                value={formData.privacySignature}
                onChange={value => updateField('privacySignature', value)}
                error={errors.privacySignature}
                required
              />
            </div>
          </section>

          {/* Versand */}
          <div className="space-y-4">
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" checked={formData.sendCopyToApplicant} onChange={event => updateField('sendCopyToApplicant', event.target.checked)} className="mt-0.5 h-4 w-4 accent-red-600" />
              <span>Eine Bestätigungskopie an meine E-Mail-Adresse senden (die IBAN wird darin zu Ihrer Sicherheit maskiert).</span>
            </label>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={isSubmitting}
                className={cn(
                  'inline-flex items-center justify-center rounded-md bg-red-600 px-6 py-3 text-sm font-semibold text-white uppercase shadow-xs transition-colors',
                  isSubmitting ? 'cursor-wait opacity-70' : 'cursor-pointer hover:bg-red-700 focus:ring-2 focus:ring-red-600 focus:ring-offset-2 focus:outline-none',
                )}
              >
                {isSubmitting ? 'Wird gesendet …' : 'Beitrittserklärung absenden'}
              </button>
              <Link href={backHref} className="text-sm text-gray-600 underline hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200">
                Abbrechen
              </Link>
            </div>
          </div>
        </form>
      </div>
    </FfPageSection>
  );
}

export default BeitrittFormContent;
