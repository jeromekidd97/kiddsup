import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Edit3,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  LogOut,
  X,
  Phone,
  Eye,
  EyeOff,
  Grid,
  Music,
} from 'lucide-react';
import type { Post, UserPrivateInfo, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { PhoneCountryInput } from './PhoneCountryInput';
import { VIBE_PRESETS } from '../lib/mediaAssets';
import { buildFullPhoneDigits, splitExistingPhone } from '../lib/countries';
import { soundEngine } from '../lib/soundEngine';

interface ProfileViewProps {
  profile: UserProfile;
  privateInfo: UserPrivateInfo | null;
  posts: Post[];
  friendsCount: number;
  theme: 'light' | 'dark';
  soundEnabled: boolean;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onUpdateProfile: (updates: {
    displayName: string;
    bio: string;
    vibe: string;
    vibeEmoji: string;
    showPhone: boolean;
    phone: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileView({
  profile,
  privateInfo,
  posts,
  friendsCount,
  theme,
  soundEnabled,
  onToggleTheme,
  onToggleSound,
  onUpdateProfile,
  onSignOut,
}: ProfileViewProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio || '');
  const [vibe, setVibe] = useState(profile.vibe || VIBE_PRESETS[0].label);
  const [vibeEmoji, setVibeEmoji] = useState(profile.vibeEmoji || VIBE_PRESETS[0].emoji);
  const initialPhone = splitExistingPhone(privateInfo?.phone);
  const [showPhone, setShowPhone] = useState(Boolean(profile.showPhone));
  const [dialCode, setDialCode] = useState(initialPhone.dialCode);
  const [localPhone, setLocalPhone] = useState(initialPhone.localNumber);
  const [saving, setSaving] = useState(false);

  const myPosts = posts.filter((p) => p.authorId === profile.uid);
  const mediaPosts = myPosts.filter((p) => p.mediaUrl);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateProfile({
        displayName: displayName.trim() || profile.displayName,
        bio: bio.trim().slice(0, 240),
        vibe: vibe.trim().slice(0, 80),
        vibeEmoji: vibeEmoji.slice(0, 16),
        showPhone,
        phone: buildFullPhoneDigits(dialCode, localPhone),
      });
      soundEngine.playSuccess();
      setEditOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Profile Hero Card */}
      <section className="liquid-glass rounded-[32px] overflow-hidden">
        <div className="relative h-40 sm:h-48 w-full bg-gradient-to-br from-[#062417] via-[#0e4a2b] to-[#2e7d32]">
          {profile.coverUrl ? (
            <img
              src={profile.coverUrl}
              alt="Profile cover"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-end justify-end p-5 text-emerald-100/40 font-display text-sm font-bold tracking-wider uppercase select-none">
              Kiddsup Uganda
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
        </div>

        <div className="px-6 pb-6">
          <div className="flex flex-wrap items-end justify-between gap-4 -mt-12 relative z-10">
            <Avatar src={profile.avatarUrl} name={profile.displayName} size="xl" storyRing online />
            <div className="flex items-center gap-2 pt-14 sm:pt-0">
              <button
                type="button"
                onClick={() => {
                  const split = splitExistingPhone(privateInfo?.phone);
                  setDisplayName(profile.displayName);
                  setBio(profile.bio || '');
                  setVibe(profile.vibe || '');
                  setVibeEmoji(profile.vibeEmoji || '🍃');
                  setShowPhone(Boolean(profile.showPhone));
                  setDialCode(split.dialCode);
                  setLocalPhone(split.localNumber);
                  setEditOpen(true);
                }}
                className="px-4 py-2 rounded-full kidds-brand-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-md shadow-emerald-600/25 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                aria-label="Sign out"
                className="w-9 h-9 rounded-full liquid-glass flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-500 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {profile.displayName}
              </h2>
              <p className="text-sm font-mono text-slate-500 dark:text-slate-400">
                @{profile.username}
              </p>
            </div>

            {profile.vibe && (
              <div className="text-sm text-slate-700 dark:text-slate-200 font-medium">
                {profile.vibeEmoji || '✨'} {profile.vibe}
              </div>
            )}

            {profile.bio && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {profile.bio}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-5 pt-2 text-sm">
              <div>
                <span className="font-display font-bold text-slate-900 dark:text-white tabular-nums">
                  {myPosts.length}
                </span>{' '}
                <span className="text-slate-500 dark:text-slate-400">posts</span>
              </div>
              <div>
                <span className="font-display font-bold text-slate-900 dark:text-white tabular-nums">
                  {friendsCount}
                </span>{' '}
                <span className="text-slate-500 dark:text-slate-400">friends</span>
              </div>
              {profile.showPhone && profile.phonePreview && (
                <div className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-mono text-xs">
                  <Phone className="w-3.5 h-3.5 text-emerald-500" />
                  {profile.phonePreview}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Preferences Bar */}
      <section className="liquid-glass rounded-3xl p-4 grid sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onToggleTheme}
          className="px-4 py-3 rounded-2xl bg-white/60 dark:bg-white/5 flex items-center justify-between text-left hover:bg-white/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Appearance
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {theme === 'dark' ? 'Deep OLED Dark Mode' : 'Iridescent Light Mode'}
            </div>
          </div>
          {theme === 'dark' ? (
            <Moon className="w-5 h-5 text-emerald-400" />
          ) : (
            <Sun className="w-5 h-5 text-amber-500" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className="px-4 py-3 rounded-2xl bg-white/60 dark:bg-white/5 flex items-center justify-between text-left hover:bg-white/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              UI Sound Effects
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {soundEnabled ? 'Pops, chimes & ringtones on' : 'Muted'}
            </div>
          </div>
          {soundEnabled ? (
            <Volume2 className="w-5 h-5 text-emerald-500" />
          ) : (
            <VolumeX className="w-5 h-5 text-slate-400" />
          )}
        </button>
      </section>

      {/* Media Grid */}
      <section className="liquid-glass rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-slate-900 dark:text-white font-display font-bold text-base">
          <Grid className="w-4 h-4 text-emerald-500" />
          Your Posts Grid
        </div>

        {mediaPosts.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {mediaPosts.map((p) => (
              <div
                key={p.id}
                className="relative aspect-square rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800"
              >
                {p.mediaType === 'video' ? (
                  <video
                    src={p.mediaUrl}
                    muted
                    playsInline
                    style={p.filterCss ? { filter: p.filterCss } : undefined}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={p.mediaUrl}
                    alt={p.caption || 'Post'}
                    referrerPolicy="no-referrer"
                    style={p.filterCss ? { filter: p.filterCss } : undefined}
                    className="w-full h-full object-cover"
                  />
                )}
                {p.songTitle && (
                  <span
                    title={`${p.songTitle} — ${p.songArtist || ''}`}
                    className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/70 border border-emerald-400/40 text-emerald-200 flex items-center justify-center"
                  >
                    <Music className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
            Photos and videos you share on the feed will appear in your grid.
          </p>
        )}
      </section>

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {editOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setEditOpen(false)}
          >
            <motion.form
              onSubmit={handleSave}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.92, y: 18, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="liquid-glass-strong rounded-[32px] w-full max-w-md p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Edit Profile
                </h3>
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-200/60 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Display Name</span>
                <input
                  type="text"
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Bio</span>
                <textarea
                  rows={3}
                  maxLength={240}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell friends what you're into..."
                  className="w-full px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white resize-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  About / Current Vibe
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={8}
                    value={vibeEmoji}
                    onChange={(e) => setVibeEmoji(e.target.value)}
                    className="w-14 text-center px-2 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-base"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={vibe}
                    onChange={(e) => setVibe(e.target.value)}
                    className="flex-1 px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Phone Number (+256 Uganda default)
                </span>
                <PhoneCountryInput
                  dialCode={dialCode}
                  onDialCodeChange={setDialCode}
                  localNumber={localPhone}
                  onLocalNumberChange={setLocalPhone}
                />
              </div>

              <button
                type="button"
                onClick={() => setShowPhone((v) => !v)}
                className="w-full px-4 py-2.5 rounded-2xl bg-slate-200/70 dark:bg-white/10 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
              >
                <span>Show phone preview on profile</span>
                {showPhone ? <Eye className="w-4 h-4 text-emerald-500" /> : <EyeOff className="w-4 h-4" />}
              </button>

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[46px] rounded-2xl kidds-brand-gradient text-white text-sm font-semibold shadow-lg shadow-emerald-600/20 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
