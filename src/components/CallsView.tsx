import React from 'react';
import { Phone, Video, PhoneIncoming, PhoneOutgoing } from 'lucide-react';
import type { CallSession, ContactEntry, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { formatRelativeTime } from '../lib/firebase';

interface CallsViewProps {
  profile: UserProfile;
  calls: CallSession[];
  contacts: ContactEntry[];
  onStartCall: (
    target: Pick<UserProfile, 'uid' | 'displayName' | 'avatarUrl'>,
    type: 'voice' | 'video',
  ) => void;
}

export function CallsView({ profile, calls, contacts, onStartCall }: CallsViewProps) {
  return (
    <div className="space-y-5 pb-8">
      <div>
        <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Voice &amp; Video Calls
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Direct peer-to-peer WebRTC calling synced over Kiddsup
        </p>
      </div>

      {/* Quick launch */}
      <section className="liquid-glass rounded-3xl p-5 space-y-3">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Start a call
        </h3>
        {contacts.length > 0 ? (
          <div className="grid sm:grid-cols-2 gap-2.5">
            {contacts.map((c) => (
              <div
                key={c.friendId}
                className="p-3 rounded-2xl bg-white/60 dark:bg-white/5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar src={c.avatarUrl} name={c.displayName} size="sm" online />
                  <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {c.displayName}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Voice call ${c.displayName}`}
                    onClick={() =>
                      onStartCall(
                        { uid: c.friendId, displayName: c.displayName, avatarUrl: c.avatarUrl },
                        'voice',
                      )
                    }
                    className="w-9 h-9 rounded-full bg-slate-200/80 dark:bg-white/10 text-slate-800 dark:text-white flex items-center justify-center cursor-pointer"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Video call ${c.displayName}`}
                    onClick={() =>
                      onStartCall(
                        { uid: c.friendId, displayName: c.displayName, avatarUrl: c.avatarUrl },
                        'video',
                      )
                    }
                    className="w-9 h-9 rounded-full kidds-brand-gradient text-white flex items-center justify-center cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Add a friend to call them, or test your camera and mic overlay directly.
            </p>
            <button
              type="button"
              onClick={() =>
                onStartCall(
                  { uid: profile.uid, displayName: 'Camera & Mic Test', avatarUrl: profile.avatarUrl },
                  'video',
                )
              }
              className="px-4 py-2 rounded-2xl kidds-brand-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Video className="w-3.5 h-3.5" />
              Test Video Call
            </button>
          </div>
        )}
      </section>

      {/* Call Log */}
      <section className="liquid-glass rounded-3xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-white/10 font-display text-base font-bold text-slate-900 dark:text-white">
          Recent Calls
        </div>
        <div className="divide-y divide-slate-200/50 dark:divide-white/5">
          {calls.map((call) => {
            const outgoing = call.callerId === profile.uid;
            const otherName = outgoing ? call.calleeName : call.callerName;
            const otherAvatar = outgoing ? call.calleeAvatar : call.callerAvatar;
            return (
              <div key={call.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={otherAvatar} name={otherName} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {otherName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      {outgoing ? (
                        <PhoneOutgoing className="w-3 h-3 text-cyan-500" />
                      ) : (
                        <PhoneIncoming className="w-3 h-3 text-violet-500" />
                      )}
                      <span>{call.type === 'video' ? 'Video' : 'Voice'}</span>
                      <span>·</span>
                      <span className="capitalize">{call.status}</span>
                      <span>·</span>
                      <span>{formatRelativeTime(call.createdAt?.toDate?.())}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onStartCall(
                      {
                        uid: outgoing ? call.calleeId : call.callerId,
                        displayName: otherName,
                        avatarUrl: otherAvatar,
                      },
                      call.type,
                    )
                  }
                  className="w-9 h-9 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center cursor-pointer"
                >
                  {call.type === 'video' ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                </button>
              </div>
            );
          })}
          {calls.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Your recent voice and video call sessions will appear here.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
