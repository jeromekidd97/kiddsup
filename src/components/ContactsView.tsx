import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  UserPlus,
  MessageCircle,
  Phone,
  Video,
  AtSign,
  Bookmark,
  Trash2,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { ContactEntry, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { PhoneCountryInput } from './PhoneCountryInput';
import { buildFullPhoneDigits, DEFAULT_COUNTRY_CODE } from '../lib/countries';
import { db, normalizeUsername } from '../lib/firebase';
import { soundEngine } from '../lib/soundEngine';

interface ContactsViewProps {
  profile: UserProfile;
  contacts: ContactEntry[];
  onMessageContact: (contact: ContactEntry) => Promise<void>;
  onStartCall: (
    target: Pick<UserProfile, 'uid' | 'displayName' | 'avatarUrl'>,
    type: 'voice' | 'video',
  ) => void;
  onOpenSelfChat: () => Promise<void>;
}

export function ContactsView({
  profile,
  contacts,
  onMessageContact,
  onStartCall,
  onOpenSelfChat,
}: ContactsViewProps) {
  const [searchMode, setSearchMode] = useState<'username' | 'phone'>('username');
  const [queryText, setQueryText] = useState('');
  const [dialCode, setDialCode] = useState(DEFAULT_COUNTRY_CODE);
  const [localPhone, setLocalPhone] = useState('');
  const [searching, setSearching] = useState(false);
  const [resultUser, setResultUser] = useState<UserProfile | null>(null);
  const [searchFeedback, setSearchFeedback] = useState<string | null>(null);

  const handleExactLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setResultUser(null);
    setSearchFeedback(null);
    if (searchMode === 'username' && !queryText.trim()) return;
    if (searchMode === 'phone' && !localPhone.trim()) return;
    setSearching(true);
    try {
      let targetUid: string | null = null;
      if (searchMode === 'username') {
        const key = normalizeUsername(queryText.trim());
        if (key.length < 3) {
          setSearchFeedback('Enter at least 3 characters for a username.');
          return;
        }
        const snap = await getDoc(doc(db, 'usernames', key));
        if (snap.exists()) {
          targetUid = snap.data().uid;
        }
      } else {
        const key = buildFullPhoneDigits(dialCode, localPhone);
        if (key.length < 7) {
          setSearchFeedback('Enter a valid phone number with country code.');
          return;
        }
        const snap = await getDoc(doc(db, 'phoneIndex', key));
        if (snap.exists()) {
          targetUid = snap.data().uid;
        }
      }

      if (!targetUid) {
        soundEngine.playErrorThud();
        setSearchFeedback('No Kiddsup account matched that exact lookup.');
        return;
      }

      if (targetUid === profile.uid) {
        soundEngine.playTap();
        setSearchFeedback('That is your own account! Use Saved Notes to message yourself.');
        return;
      }

      const userSnap = await getDoc(doc(db, 'users', targetUid));
      if (!userSnap.exists()) {
        soundEngine.playErrorThud();
        setSearchFeedback('Profile could not be loaded.');
        return;
      }
      setResultUser(userSnap.data() as UserProfile);
      soundEngine.playSuccess();
    } catch {
      soundEngine.playErrorThud();
      setSearchFeedback('Could not search right now. Check your connection.');
    } finally {
      setSearching(false);
    }
  };

  const handleAddContact = async (target: UserProfile) => {
    await setDoc(doc(db, 'users', profile.uid, 'contacts', target.uid), {
      ownerId: profile.uid,
      friendId: target.uid,
      username: target.username,
      displayName: target.displayName,
      avatarUrl: target.avatarUrl || '',
      vibe: target.vibe || '',
      addedAt: serverTimestamp(),
    });
    soundEngine.playFriendAdded();
    setResultUser(null);
    setQueryText('');
    setLocalPhone('');
    setSearchFeedback(`Added @${target.username} to your contacts.`);
  };

  const handleRemoveContact = async (friendId: string) => {
    await deleteDoc(doc(db, 'users', profile.uid, 'contacts', friendId));
    soundEngine.playDeleteTick();
  };

  const alreadyAdded = resultUser
    ? contacts.some((c) => c.friendId === resultUser.uid)
    : false;

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Contacts &amp; Discovery
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Add friends by exact username or phone number to unlock private chats and calling
        </p>
      </div>

      {/* Exact Lookup Card */}
      <div className="liquid-glass rounded-3xl p-5 space-y-4">
        <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70">
          <button
            type="button"
            onClick={() => {
              setSearchMode('username');
              setResultUser(null);
              setSearchFeedback(null);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              searchMode === 'username'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <AtSign className="w-3.5 h-3.5" />
            By Username
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchMode('phone');
              setResultUser(null);
              setSearchFeedback(null);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              searchMode === 'phone'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Phone className="w-3.5 h-3.5" />
            By Phone
          </button>
        </div>

        <form onSubmit={handleExactLookup} className="flex flex-col sm:flex-row gap-2">
          {searchMode === 'username' ? (
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Exact username (e.g. okello)"
                className="w-full h-[46px] pl-10 pr-4 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          ) : (
            <PhoneCountryInput
              dialCode={dialCode}
              onDialCodeChange={setDialCode}
              localNumber={localPhone}
              onLocalNumberChange={setLocalPhone}
              className="flex-1"
            />
          )}
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="submit"
            disabled={searching || (searchMode === 'username' ? !queryText.trim() : !localPhone.trim())}
            className="h-[46px] px-5 rounded-2xl kidds-brand-gradient text-white text-xs font-semibold shadow-lg shadow-emerald-600/20 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {searching ? 'Finding...' : 'Find'}
          </motion.button>
        </form>

        {searchFeedback && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">{searchFeedback}</p>
        )}

        {resultUser && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/65 dark:bg-slate-900/65 border border-slate-200/80 dark:border-white/10"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar src={resultUser.avatarUrl} name={resultUser.displayName} size="md" storyRing />
              <div className="min-w-0">
                <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                  {resultUser.displayName}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  @{resultUser.username}
                  {resultUser.vibe ? ` · ${resultUser.vibe}` : ''}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={alreadyAdded}
              onClick={() => void handleAddContact(resultUser)}
              className="px-4 py-2 rounded-xl kidds-brand-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {alreadyAdded ? 'Added' : 'Add Friend'}
            </button>
          </motion.div>
        )}
      </div>

      {/* Saved Notes Quick Card */}
      <button
        type="button"
        onClick={() => void onOpenSelfChat()}
        className="w-full liquid-glass rounded-3xl p-4 flex items-center justify-between gap-3 text-left hover:bg-white/60 dark:hover:bg-white/5 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl kidds-brand-gradient text-white flex items-center justify-center shadow-md shadow-emerald-600/20">
            <Bookmark className="w-5 h-5" />
          </div>
          <div>
            <div className="font-semibold text-sm text-slate-900 dark:text-white">
              Saved Notes (You)
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Send yourself files, voice notes, and GPS pins
            </div>
          </div>
        </div>
        <MessageCircle className="w-5 h-5 text-emerald-500" />
      </button>

      {/* Friends list */}
      <section className="liquid-glass rounded-3xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between">
          <span className="font-display text-base font-bold text-slate-900 dark:text-white">
            Your Friends
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {contacts.length}
          </span>
        </div>

        <div className="divide-y divide-slate-200/50 dark:divide-white/5">
          {contacts.map((c) => (
            <div key={c.friendId} className="px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar src={c.avatarUrl} name={c.displayName} size="md" online />
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {c.displayName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    @{c.username}
                    {c.vibe ? ` · ${c.vibe}` : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label="Message friend"
                  onClick={() => void onMessageContact(c)}
                  className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Voice call friend"
                  onClick={() =>
                    onStartCall(
                      { uid: c.friendId, displayName: c.displayName, avatarUrl: c.avatarUrl },
                      'voice',
                    )
                  }
                  className="w-9 h-9 rounded-full bg-slate-200/75 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Video call friend"
                  onClick={() =>
                    onStartCall(
                      { uid: c.friendId, displayName: c.displayName, avatarUrl: c.avatarUrl },
                      'video',
                    )
                  }
                  className="w-9 h-9 rounded-full bg-slate-200/75 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Remove friend"
                  onClick={() => void handleRemoveContact(c.friendId)}
                  className="w-9 h-9 rounded-full hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {contacts.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No friends added yet. Search by exact @username or phone number above to connect in real time.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
