import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Phone, AtSign, Sparkles, ShieldCheck, Moon, Sun, Volume2, VolumeX, MapPin, Calendar } from 'lucide-react';
import { KiddsupLogo } from './KiddsupLogo';
import { PhoneCountryInput } from './PhoneCountryInput';
import { VIBE_PRESETS } from '../lib/mediaAssets';
import { buildFullPhoneDigits, DEFAULT_COUNTRY_CODE } from '../lib/countries';
import { normalizeUsername } from '../lib/firebase';

interface AuthGateProps {
  mode: 'signin' | 'onboarding';
  initialName?: string;
  initialEmail?: string;
  theme: 'light' | 'dark';
  soundEnabled: boolean;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onGoogleSignIn: () => Promise<void>;
  onCompleteOnboarding: (payload: {
    displayName: string;
    username: string;
    phone: string;
    vibe: string;
    vibeEmoji: string;
  }) => Promise<string | null>;
}

export function AuthGate({
  mode,
  initialName = '',
  initialEmail = '',
  theme,
  soundEnabled,
  onToggleTheme,
  onToggleSound,
  onGoogleSignIn,
  onCompleteOnboarding,
}: AuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authTab, setAuthTab] = useState<'username' | 'phone'>('username');

  const [displayName, setDisplayName] = useState(initialName || '');
  const [username, setUsername] = useState(
    normalizeUsername(initialEmail.split('@')[0] || initialName || ''),
  );
  const [dialCode, setDialCode] = useState(DEFAULT_COUNTRY_CODE);
  const [localPhone, setLocalPhone] = useState('');
  const [selectedVibe, setSelectedVibe] = useState(VIBE_PRESETS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [onboardError, setOnboardError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardError(null);
    const cleanUser = normalizeUsername(username);
    if (cleanUser.length < 3) {
      setOnboardError('Username must be at least 3 characters (letters, numbers, _ or .).');
      return;
    }
    if (!displayName.trim()) {
      setOnboardError('Please enter a display name.');
      return;
    }
    const cleanPhone = buildFullPhoneDigits(dialCode, localPhone);
    if (localPhone.trim() && cleanPhone.length < 7) {
      setOnboardError('Enter a valid phone number (at least 7 digits with country code) or leave it blank.');
      return;
    }

    setSubmitting(true);
    try {
      const err = await onCompleteOnboarding({
        displayName: displayName.trim().slice(0, 60),
        username: cleanUser,
        phone: cleanPhone,
        vibe: selectedVibe.label,
        vibeEmoji: selectedVibe.emoji,
      });
      if (err) setOnboardError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen kidds-canvas relative overflow-hidden flex flex-col">
      {/* Top utility row */}
      <div className="relative z-10 flex items-center justify-between px-5 py-4 lg:px-10">
        <div className="flex items-center gap-2.5">
          <KiddsupLogo size={36} glow />
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Kiddsup
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sounds' : 'Unmute sounds'}
            className="w-10 h-10 rounded-full liquid-glass flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-90 transition-transform"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 rounded-full liquid-glass flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-90 transition-transform"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main split layout */}
      <div className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-5 pb-10 pt-2 lg:py-8 grid lg:grid-cols-12 gap-8 items-center">
        {/* Visual Story Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 24 }}
          className="hidden lg:flex lg:col-span-7 flex-col gap-6"
        >
          <div className="space-y-4">
            <h1 className="font-display text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.06] text-balance">
              Uganda&apos;s home for real chats, stories &amp; live events.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              Connect with friends across Uganda and beyond using +256 or any country code. Share authentic 24-hour stories, see who views them, track local happenings, and call in HD.
            </p>
          </div>

          <div className="relative rounded-3xl overflow-hidden liquid-glass p-2 shadow-2xl shadow-emerald-600/15">
            <div className="relative rounded-2xl overflow-hidden p-8 bg-gradient-to-br from-[#062417] via-[#0b3d25] to-[#1a5f2d] text-white">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2 max-w-md">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <MapPin className="w-3.5 h-3.5" />
                    Pearl of Africa · Live Sync
                  </div>
                  <div className="font-display text-2xl font-extrabold leading-tight">
                    Zero fake posts. Only real people and verified local events.
                  </div>
                  <p className="text-sm text-emerald-100/80">
                    Kampala · Entebbe · Jinja · Gulu · Mbarara · Mbale
                  </p>
                </div>
                <div className="p-2.5 rounded-3xl bg-white/10 border border-white/15 shrink-0">
                  <KiddsupLogo size={58} glow />
                </div>
              </div>
              <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center gap-4 text-xs text-emerald-100/90">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-amber-300" />
                  Default +256 &amp; global codes
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-300" />
                  Community &amp; live web events
                </span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Auth / Onboarding Liquid-Glass Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 250, damping: 22 }}
          className="lg:col-span-5 w-full max-w-md mx-auto"
        >
          {mode === 'signin' ? (
            <div className="liquid-glass-strong rounded-[32px] p-7 sm:p-8 space-y-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="p-3 rounded-3xl liquid-glass shadow-lg shadow-emerald-600/20">
                  <KiddsupLogo size={64} glow />
                </div>
                <div>
                  <h2 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Welcome to Kiddsup
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Connect across Uganda and globally with stories, events, files, and HD calls.
                  </p>
                </div>
              </div>

              {/* Segmented selector showing identity options */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70">
                <button
                  type="button"
                  onClick={() => setAuthTab('username')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                    authTab === 'username'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <AtSign className="w-3.5 h-3.5" />
                  Unique Username
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('phone')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                    authTab === 'phone'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  Phone Discovery
                </button>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-center px-1">
                {authTab === 'username'
                  ? 'Continue with Google to verify your account and claim your unique @username for private messaging and feeds.'
                  : 'Verify with Google, then add your +256 Uganda (or any international) phone number privately for exact lookup.'}
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="w-full min-h-[50px] rounded-2xl kidds-brand-gradient text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-xl shadow-emerald-600/25 disabled:opacity-60 cursor-pointer"
              >
                {signingIn ? (
                  <span>Connecting...</span>
                ) : (
                  <>
                    <span>Continue with Google</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </motion.button>

              {authError && (
                <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs px-4 py-3">
                  {authError}
                </div>
              )}

              <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Private phone &amp; email stored in owner-only vault</span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitProfile} className="liquid-glass-strong rounded-[32px] p-7 sm:p-8 space-y-5">
              <div className="space-y-1.5 text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl kidds-brand-gradient text-white shadow-lg shadow-emerald-600/25 mb-1">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                  Claim your Kiddsup ID
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Friends will find you using your @username or phone number (+256 default).
                </p>
              </div>

              <div className="space-y-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Display Name</span>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your real name"
                    className="w-full px-4 py-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Unique Username</span>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-semibold">
                      @
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={30}
                      value={username}
                      onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                      placeholder="yourname"
                      className="w-full pl-8 pr-4 py-3 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </label>

                <div className="space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Phone Number (Optional, +256 Uganda default)
                  </span>
                  <PhoneCountryInput
                    dialCode={dialCode}
                    onDialCodeChange={setDialCode}
                    localNumber={localPhone}
                    onLocalNumberChange={setLocalPhone}
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Current Vibe</span>
                  <div className="grid grid-cols-2 gap-2">
                    {VIBE_PRESETS.slice(0, 4).map((preset) => {
                      const active = selectedVibe.label === preset.label;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setSelectedVibe(preset)}
                          className={`px-3 py-2 rounded-xl text-left text-xs font-medium transition-all flex items-center gap-2 border ${
                            active
                              ? 'bg-emerald-500/15 border-emerald-500 text-slate-900 dark:text-white'
                              : 'bg-white/60 dark:bg-slate-900/50 border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span>{preset.emoji}</span>
                          <span className="truncate">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {onboardError && (
                <div className="rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs px-4 py-3">
                  {onboardError}
                </div>
              )}

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-2xl kidds-brand-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-xl shadow-emerald-600/25 disabled:opacity-60 cursor-pointer"
              >
                <span>{submitting ? 'Creating profile...' : 'Enter Kiddsup'}</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  );
}
