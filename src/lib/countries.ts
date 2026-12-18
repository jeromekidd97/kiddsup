export interface CountryDial {
  code: string; // e.g. '+256'
  iso: string;  // e.g. 'UG'
  name: string;
  flag: string;
}

export const COUNTRIES: CountryDial[] = [
  { code: '+256', iso: 'UG', name: 'Uganda', flag: '🇺🇬' },
  { code: '+254', iso: 'KE', name: 'Kenya', flag: '🇰🇪' },
  { code: '+255', iso: 'TZ', name: 'Tanzania', flag: '🇹🇿' },
  { code: '+250', iso: 'RW', name: 'Rwanda', flag: '🇷🇼' },
  { code: '+257', iso: 'BI', name: 'Burundi', flag: '🇧🇮' },
  { code: '+211', iso: 'SS', name: 'South Sudan', flag: '🇸🇸' },
  { code: '+243', iso: 'CD', name: 'DR Congo', flag: '🇨🇩' },
  { code: '+251', iso: 'ET', name: 'Ethiopia', flag: '🇪🇹' },
  { code: '+234', iso: 'NG', name: 'Nigeria', flag: '🇳🇬' },
  { code: '+233', iso: 'GH', name: 'Ghana', flag: '🇬🇭' },
  { code: '+27', iso: 'ZA', name: 'South Africa', flag: '🇿🇦' },
  { code: '+44', iso: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: '+1', iso: 'US', name: 'USA / Canada', flag: '🇺🇸' },
  { code: '+91', iso: 'IN', name: 'India', flag: '🇮🇳' },
  { code: '+971', iso: 'AE', name: 'UAE', flag: '🇦🇪' },
  { code: '+49', iso: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: '+33', iso: 'FR', name: 'France', flag: '🇫🇷' },
  { code: '+61', iso: 'AU', name: 'Australia', flag: '🇦🇺' },
];

export const DEFAULT_COUNTRY_CODE = '+256';

export const UGANDA_CITIES = [
  'Kampala',
  'Entebbe',
  'Jinja',
  'Gulu',
  'Mbarara',
  'Mbale',
  'Fort Portal',
  'Lira',
  'Arua',
  'Masaka',
  'Soroti',
  'Kabale',
  'Kasese',
  'Hoima',
] as const;

export function buildFullPhoneDigits(dialCode: string, localNumber: string): string {
  const codeDigits = dialCode.replace(/\D/g, '');
  const localDigits = localNumber.replace(/\D/g, '').replace(/^0+/, '');
  if (!localDigits) return '';
  return `${codeDigits}${localDigits}`.slice(0, 20);
}

export function splitExistingPhone(fullDigits?: string): { dialCode: string; localNumber: string } {
  const digits = (fullDigits || '').replace(/\D/g, '');
  if (!digits) return { dialCode: DEFAULT_COUNTRY_CODE, localNumber: '' };
  const sorted = [...COUNTRIES].sort((a, b) => b.code.length - a.code.length);
  for (const c of sorted) {
    const cd = c.code.replace(/\D/g, '');
    if (digits.startsWith(cd) && digits.length > cd.length) {
      return { dialCode: c.code, localNumber: digits.slice(cd.length) };
    }
  }
  return { dialCode: DEFAULT_COUNTRY_CODE, localNumber: digits };
}
