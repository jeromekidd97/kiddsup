import React from 'react';
import { COUNTRIES } from '../lib/countries';

interface PhoneCountryInputProps {
  dialCode: string;
  onDialCodeChange: (code: string) => void;
  localNumber: string;
  onLocalNumberChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export function PhoneCountryInput({
  dialCode,
  onDialCodeChange,
  localNumber,
  onLocalNumberChange,
  placeholder = '772 123 456',
  required = false,
  className = '',
}: PhoneCountryInputProps) {
  const isKnownCode = COUNTRIES.some((c) => c.code === dialCode);

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <select
        aria-label="Country dial code"
        value={isKnownCode ? dialCode : 'custom'}
        onChange={(e) => {
          const val = e.target.value;
          if (val === 'custom') onDialCodeChange('+');
          else onDialCodeChange(val);
        }}
        className="h-[46px] px-2.5 rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-xs font-mono font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shrink-0 cursor-pointer"
      >
        {COUNTRIES.map((c) => (
          <option key={c.iso} value={c.code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
            {c.flag} {c.code}
          </option>
        ))}
        <option value="custom" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
          Other +
        </option>
      </select>

      {!isKnownCode && (
        <input
          type="text"
          maxLength={5}
          value={dialCode}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
            onDialCodeChange(digits ? `+${digits}` : '+');
          }}
          placeholder="+256"
          aria-label="Custom country code"
          className="w-16 h-[46px] px-2 rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-xs font-mono font-semibold text-slate-900 dark:text-white text-center focus:outline-none focus:ring-2 focus:ring-emerald-500 shrink-0"
        />
      )}

      <input
        type="tel"
        required={required}
        maxLength={15}
        value={localNumber}
        onChange={(e) => onLocalNumberChange(e.target.value)}
        placeholder={placeholder}
        className="flex-1 min-w-0 h-[46px] px-4 rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
    </div>
  );
}
