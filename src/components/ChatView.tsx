import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Phone,
  Video,
  Paperclip,
  Mic,
  Square,
  Send,
  MapPin,
  FileText,
  Download,
  Check,
  CheckCheck,
  ArrowLeft,
  X,
  Image as ImageIcon,
  Bookmark,
  Search,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { Chat, ContactEntry, Message, MessageType, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { LocationMapCard } from './LocationMapCard';
import { db, formatFileSize, formatRelativeTime, makeChatId } from '../lib/firebase';
import { soundEngine } from '../lib/soundEngine';
import { uploadUniversalFile } from '../lib/storageService';

interface ChatViewProps {
  profile: UserProfile;
  chats: Chat[];
  contacts: ContactEntry[];
  activeChatId: string | null;
  dark: boolean;
  onSelectChat: (chatId: string | null) => void;
  onStartCall: (
    target: Pick<UserProfile, 'uid' | 'displayName' | 'avatarUrl'>,
    type: 'voice' | 'video',
  ) => void;
  onOpenSelfChat: () => Promise<void>;
}

export function ChatView({
  profile,
  chats,
  contacts,
  activeChatId,
  dark,
  onSelectChat,
  onStartCall,
  onOpenSelfChat,
}: ChatViewProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [attachOpen, setAttachOpen] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [sharingLoc, setSharingLoc] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeChat = chats.find((c) => c.id === activeChatId) || null;

  const getOtherParticipant = (chat: Chat) => {
    const isSelf = chat.participants[0] === chat.participants[1];
    if (isSelf) {
      return {
        uid: profile.uid,
        displayName: 'Saved Notes',
        username: profile.username,
        avatarUrl: profile.avatarUrl,
        isSelf: true,
      };
    }
    const otherUid = chat.participants.find((id) => id !== profile.uid) || chat.participants[0];
    const fromProfiles = chat.participantProfiles?.[otherUid];
    const fromContacts = contacts.find((c) => c.friendId === otherUid);
    return {
      uid: otherUid,
      displayName: fromProfiles?.displayName || fromContacts?.displayName || 'Friend',
      username: fromProfiles?.username || fromContacts?.username || 'member',
      avatarUrl: fromProfiles?.avatarUrl || fromContacts?.avatarUrl,
      isSelf: false,
    };
  };

  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'chats', activeChatId, 'messages'),
      where('chatId', '==', activeChatId),
      limit(100),
    );
    let initialLoad = true;
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.map((d) => d.data() as Message);
        docs.sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
        setMessages(docs);

        if (!initialLoad) {
          snap.docChanges().forEach((chg) => {
            if (chg.type === 'added') {
              const m = chg.doc.data() as Message;
              if (m.senderId !== profile.uid) {
                soundEngine.playMessageReceive();
              }
            }
          });
        }
        initialLoad = false;

        // Mark unread messages as read
        docs.forEach((m) => {
          if (m.senderId !== profile.uid && !m.readBy.includes(profile.uid)) {
            updateDoc(doc(db, 'chats', activeChatId, 'messages', m.id), {
              readBy: Array.from(new Set([...m.readBy, profile.uid])).slice(0, 2),
            }).catch(() => {});
          }
        });
      },
      (err) => console.warn('Messages listener warning:', err),
    );
    return unsub;
  }, [activeChatId, profile.uid]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChatId]);

  const setTypingState = (isTyping: boolean) => {
    if (!activeChat) return;
    const current = activeChat.typingUserIds || [];
    const next = isTyping
      ? Array.from(new Set([...current, profile.uid])).slice(0, 2)
      : current.filter((id) => id !== profile.uid);
    if (next.length === current.length && next.every((v, i) => v === current[i])) return;
    updateDoc(doc(db, 'chats', activeChat.id), {
      typingUserIds: next,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    setTypingState(val.trim().length > 0);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => setTypingState(false), 2000);
  };

  const sendMessage = async (
    payload: {
      type: MessageType;
      text?: string;
      fileName?: string;
      fileSize?: number;
      fileMime?: string;
      fileUrl?: string;
      audioDuration?: number;
      latitude?: number;
      longitude?: number;
      locationName?: string;
      isLiveLocation?: boolean;
    },
    previewLabel: string,
  ) => {
    if (!activeChat) return;
    const msgId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const msgDoc: Record<string, unknown> = {
      id: msgId,
      chatId: activeChat.id,
      senderId: profile.uid,
      type: payload.type,
      readBy: [profile.uid],
      createdAt: serverTimestamp(),
    };
    if (payload.text !== undefined) msgDoc.text = payload.text;
    if (payload.fileName !== undefined) msgDoc.fileName = payload.fileName;
    if (payload.fileSize !== undefined) msgDoc.fileSize = payload.fileSize;
    if (payload.fileMime !== undefined) msgDoc.fileMime = payload.fileMime;
    if (payload.fileUrl !== undefined) msgDoc.fileUrl = payload.fileUrl;
    if (payload.audioDuration !== undefined) msgDoc.audioDuration = payload.audioDuration;
    if (payload.latitude !== undefined) msgDoc.latitude = payload.latitude;
    if (payload.longitude !== undefined) msgDoc.longitude = payload.longitude;
    if (payload.locationName !== undefined) msgDoc.locationName = payload.locationName;
    if (payload.isLiveLocation !== undefined) msgDoc.isLiveLocation = payload.isLiveLocation;

    soundEngine.playMessageSend();
    await setDoc(doc(db, 'chats', activeChat.id, 'messages', msgId), msgDoc);
    await updateDoc(doc(db, 'chats', activeChat.id), {
      lastMessage: previewLabel.slice(0, 280),
      lastMessageType: payload.type,
      lastSenderId: profile.uid,
      typingUserIds: (activeChat.typingUserIds || []).filter((id) => id !== profile.uid),
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !activeChat) return;
    const text = draft.trim().slice(0, 2000);
    setDraft('');
    await sendMessage({ type: 'text', text }, text);
  };

  const handleFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeChat) return;
    setAttachOpen(false);
    soundEngine.playFileAttach();
    setUploadPct(5);
    try {
      const res = await uploadUniversalFile(file, `chats/${activeChat.id}`, profile.uid, (p) =>
        setUploadPct(p),
      );
      let msgType: MessageType = 'file';
      if (file.type.startsWith('image/')) msgType = 'image';
      else if (file.type.startsWith('video/')) msgType = 'video';
      else if (file.type.startsWith('audio/')) msgType = 'audio';

      await sendMessage(
        {
          type: msgType,
          fileName: res.fileName,
          fileSize: res.fileSize,
          fileMime: res.fileMime,
          fileUrl: res.url,
          text: msgType === 'file' ? res.fileName : undefined,
        },
        msgType === 'file' ? `File: ${res.fileName}` : `Sent ${msgType}`,
      );
    } finally {
      setUploadPct(null);
    }
  };

  const handleToggleVoiceRecord = async () => {
    if (recording) {
      recorderRef.current?.stop();
      soundEngine.playVoiceStop();
      setRecording(false);
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      const startedAt = Date.now();
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        const file = new File([blob], `voice-note-${Date.now()}.webm`, {
          type: blob.type || 'audio/webm',
        });
        setUploadPct(20);
        try {
          const res = await uploadUniversalFile(file, `voice/${activeChat?.id || 'notes'}`, profile.uid, (p) =>
            setUploadPct(p),
          );
          await sendMessage(
            {
              type: 'audio',
              fileName: file.name,
              fileSize: file.size,
              fileMime: file.type,
              fileUrl: res.url,
              audioDuration: duration,
            },
            `Voice note (${duration}s)`,
          );
        } finally {
          setUploadPct(null);
          setRecSeconds(0);
        }
      };
      recorderRef.current = mr;
      mr.start();
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
      soundEngine.playVoiceStart();
    } catch {
      alert('Microphone permission is required to record a voice note.');
    }
  };

  const handleShareLocation = async (isLive: boolean) => {
    setAttachOpen(false);
    soundEngine.playLocationPin();
    setSharingLoc(true);
    const sendCoords = async (lat: number, lng: number, label: string) => {
      await sendMessage(
        {
          type: 'location',
          latitude: lat,
          longitude: lng,
          locationName: label,
          isLiveLocation: isLive,
          text: isLive ? 'Sharing live location' : 'Shared GPS location',
        },
        isLive ? 'Live location pin' : 'Shared location pin',
      );
      setSharingLoc(false);
    };

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void sendCoords(
            pos.coords.latitude,
            pos.coords.longitude,
            isLive ? 'Live GPS Location' : 'Current Location',
          );
        },
        () => {
          void sendCoords(37.7749, -122.4194, isLive ? 'Live Pin (San Francisco)' : 'San Francisco, CA');
        },
        { enableHighAccuracy: true, timeout: 6000 },
      );
    } else {
      await sendCoords(37.7749, -122.4194, 'San Francisco, CA');
    }
  };

  const filteredChats = chats.filter((c) => {
    if (!searchFilter.trim()) return true;
    const other = getOtherParticipant(c);
    const q = searchFilter.toLowerCase();
    return (
      other.displayName.toLowerCase().includes(q) ||
      other.username.toLowerCase().includes(q) ||
      c.lastMessage.toLowerCase().includes(q)
    );
  });

  const activeOther = activeChat ? getOtherParticipant(activeChat) : null;
  const otherIsTyping =
    activeChat && activeOther && !activeOther.isSelf
      ? (activeChat.typingUserIds || []).includes(activeOther.uid)
      : false;

  const openChatWithContact = async (c: ContactEntry) => {
    const cid = makeChatId(profile.uid, c.friendId);
    const existing = chats.find((ch) => ch.id === cid);
    if (existing) {
      onSelectChat(existing.id);
      return;
    }
    await setDoc(doc(db, 'chats', cid), {
      id: cid,
      participants: [profile.uid, c.friendId].sort(),
      participantProfiles: {
        [profile.uid]: {
          uid: profile.uid,
          displayName: profile.displayName,
          username: profile.username,
          avatarUrl: profile.avatarUrl || '',
        },
        [c.friendId]: {
          uid: c.friendId,
          displayName: c.displayName,
          username: c.username,
          avatarUrl: c.avatarUrl || '',
        },
      },
      lastMessage: 'Connected on Kiddsup',
      lastMessageType: 'text',
      typingUserIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    onSelectChat(cid);
  };

  return (
    <div className="grid lg:grid-cols-12 gap-4 h-[calc(100vh-140px)] lg:h-[calc(100vh-56px)] min-h-[520px]">
      {/* Inbox List */}
      <aside
        className={`${
          activeChat ? 'hidden lg:flex' : 'flex'
        } lg:col-span-5 flex-col liquid-glass rounded-3xl overflow-hidden`}
      >
        <div className="p-4 border-b border-slate-200/70 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Chats
            </h2>
            <button
              type="button"
              onClick={() => void onOpenSelfChat()}
              className="px-3 py-1.5 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              Saved Notes
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search chats..."
              className="w-full pl-9 pr-4 py-2 rounded-2xl bg-white/75 dark:bg-slate-900/65 border border-slate-200/80 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200/50 dark:divide-white/5">
          {filteredChats.map((chat) => {
            const other = getOtherParticipant(chat);
            const selected = chat.id === activeChatId;
            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  onSelectChat(chat.id);
                }}
                className={`w-full px-4 py-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'bg-cyan-500/12 dark:bg-cyan-400/10'
                    : 'hover:bg-white/40 dark:hover:bg-white/5'
                }`}
              >
                <Avatar
                  src={other.avatarUrl}
                  name={other.displayName}
                  size="md"
                  online={!other.isSelf}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {other.displayName}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      {formatRelativeTime(chat.lastMessageAt?.toDate?.() || chat.updatedAt?.toDate?.())}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {chat.typingUserIds?.includes(other.uid) && !other.isSelf
                      ? 'Typing...'
                      : chat.lastMessage}
                  </div>
                </div>
              </button>
            );
          })}

          {filteredChats.length === 0 && (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No conversations yet. Start with Saved Notes to test voice notes, files, and live GPS pins.
              </p>
              <button
                type="button"
                onClick={() => void onOpenSelfChat()}
                className="px-4 py-2 rounded-2xl kidds-brand-gradient text-white text-xs font-semibold shadow-md cursor-pointer"
              >
                Open Saved Notes
              </button>
            </div>
          )}

          {/* Quick start from contacts */}
          {contacts.length > 0 && (
            <div className="p-3 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                Added contacts
              </div>
              {contacts.map((c) => (
                <button
                  key={c.friendId}
                  type="button"
                  onClick={() => void openChatWithContact(c)}
                  className="w-full px-2.5 py-2 rounded-2xl flex items-center gap-2.5 hover:bg-white/50 dark:hover:bg-white/5 text-left cursor-pointer"
                >
                  <Avatar src={c.avatarUrl} name={c.displayName} size="xs" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-white truncate">
                      {c.displayName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      @{c.username}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* Active Chat Thread */}
      <section
        className={`${
          activeChat ? 'flex' : 'hidden lg:flex'
        } lg:col-span-7 flex-col liquid-glass rounded-3xl overflow-hidden`}
      >
        {activeChat && activeOther ? (
          <>
            {/* Thread Header */}
            <header className="px-4 py-3 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectChat(null)}
                  className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200"
                  aria-label="Back to chats"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <Avatar
                  src={activeOther.avatarUrl}
                  name={activeOther.displayName}
                  size="sm"
                  online={!activeOther.isSelf}
                />
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {activeOther.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {otherIsTyping
                      ? 'Typing...'
                      : activeOther.isSelf
                      ? 'Private cloud scratchpad'
                      : `@${activeOther.username} · Online`}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <motion.button
                  whileTap={{ scale: 0.88 }}
                  type="button"
                  aria-label="Voice call"
                  onClick={() =>
                    onStartCall(
                      {
                        uid: activeOther.uid,
                        displayName: activeOther.displayName,
                        avatarUrl: activeOther.avatarUrl,
                      },
                      'voice',
                    )
                  }
                  className="w-10 h-10 rounded-full bg-slate-200/70 dark:bg-white/10 text-slate-800 dark:text-white flex items-center justify-center hover:bg-cyan-500/20 cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.88 }}
                  type="button"
                  aria-label="Video call"
                  onClick={() =>
                    onStartCall(
                      {
                        uid: activeOther.uid,
                        displayName: activeOther.displayName,
                        avatarUrl: activeOther.avatarUrl,
                      },
                      'video',
                    )
                  }
                  className="w-10 h-10 rounded-full kidds-brand-gradient text-white flex items-center justify-center shadow-md shadow-cyan-500/20 cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                </motion.button>
              </div>
            </header>

            {/* Messages Stream */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {messages.map((msg) => {
                const mine = msg.senderId === profile.uid;
                const read = msg.readBy.length >= 2 || activeOther.isSelf;
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 12, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] sm:max-w-[74%] rounded-3xl px-4 py-2.5 shadow-sm ${
                        mine
                          ? 'kidds-brand-gradient text-white rounded-br-lg'
                          : 'bg-white/85 dark:bg-slate-800/85 text-slate-900 dark:text-white rounded-bl-lg border border-slate-200/70 dark:border-white/10'
                      }`}
                    >
                      {msg.type === 'location' &&
                        typeof msg.latitude === 'number' &&
                        typeof msg.longitude === 'number' && (
                          <div className="my-1">
                            <LocationMapCard
                              latitude={msg.latitude}
                              longitude={msg.longitude}
                              locationName={msg.locationName}
                              isLiveLocation={msg.isLiveLocation}
                              dark={dark}
                            />
                          </div>
                        )}

                      {msg.type === 'image' && msg.fileUrl && (
                        <img
                          src={msg.fileUrl}
                          alt={msg.fileName || 'Shared image'}
                          referrerPolicy="no-referrer"
                          className="rounded-2xl max-h-64 w-full object-cover my-1"
                        />
                      )}

                      {msg.type === 'video' && msg.fileUrl && (
                        <video
                          src={msg.fileUrl}
                          controls
                          playsInline
                          className="rounded-2xl max-h-64 w-full object-cover my-1"
                        />
                      )}

                      {msg.type === 'audio' && msg.fileUrl && (
                        <div className="flex flex-col gap-1 my-1 min-w-[210px]">
                          <audio src={msg.fileUrl} controls className="w-full h-9" />
                          {msg.audioDuration && (
                            <span className="text-[10px] opacity-80 font-mono tabular-nums">
                              Voice note · {msg.audioDuration}s
                            </span>
                          )}
                        </div>
                      )}

                      {msg.type === 'file' && (
                        <a
                          href={msg.fileUrl || '#'}
                          download={msg.fileName || 'file'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`my-1 flex items-center gap-3 p-3 rounded-2xl transition-opacity hover:opacity-90 ${
                            mine ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-900/80'
                          }`}
                        >
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              mine ? 'bg-white/25' : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                            }`}
                          >
                            <FileText className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold truncate">{msg.fileName || 'Attachment'}</div>
                            <div className="text-[10px] opacity-80 font-mono tabular-nums">
                              {formatFileSize(msg.fileSize)} · {(msg.fileMime || 'file').split('/').pop()?.toUpperCase()}
                            </div>
                          </div>
                          <Download className="w-4 h-4 shrink-0" />
                        </a>
                      )}

                      {msg.type === 'text' && msg.text && (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      )}

                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                          mine ? 'text-white/80' : 'text-slate-400'
                        }`}
                      >
                        <span>{formatRelativeTime(msg.createdAt?.toDate?.())}</span>
                        {mine &&
                          (read ? (
                            <CheckCheck className="w-3.5 h-3.5 text-cyan-200" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          ))}
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              {messages.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4 space-y-2">
                  <p className="font-display text-lg font-bold text-slate-800 dark:text-white">
                    Say hello to {activeOther.displayName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                    Send text, voice notes, any file type (PDF, ZIP, APK, HD video), or share a live GPS location pin.
                  </p>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Upload progress indicator */}
            {(uploadPct !== null || sharingLoc) && (
              <div className="px-4 py-2 bg-cyan-500/10 border-t border-cyan-500/20 text-xs font-medium text-cyan-700 dark:text-cyan-300 flex items-center justify-between">
                <span>{sharingLoc ? 'Pinning GPS location...' : `Uploading attachment (${uploadPct}%)...`}</span>
              </div>
            )}

            {/* Attachment Popover */}
            <AnimatePresence>
              {attachOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 14, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  className="mx-3 mb-2 p-2.5 rounded-2xl liquid-glass-strong grid grid-cols-2 sm:grid-cols-4 gap-2"
                >
                  <button
                    type="button"
                    onClick={() => mediaInputRef.current?.click()}
                    className="p-2.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 flex flex-col items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                  >
                    <ImageIcon className="w-5 h-5 text-cyan-500" />
                    Photo / Video
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 flex flex-col items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                  >
                    <FileText className="w-5 h-5 text-violet-500" />
                    Any File / APK
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareLocation(false)}
                    className="p-2.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 flex flex-col items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                  >
                    <MapPin className="w-5 h-5 text-rose-500" />
                    Current Pin
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareLocation(true)}
                    className="p-2.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 flex flex-col items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                  >
                    <MapPin className="w-5 h-5 text-emerald-500" />
                    Live Location
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Hidden inputs for universal files & media */}
            <input
              ref={mediaInputRef}
              type="file"
              accept="image/*,video/*,audio/*"
              onChange={(e) => void handleFileChosen(e)}
              className="hidden"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="*/*"
              onChange={(e) => void handleFileChosen(e)}
              className="hidden"
            />

            {/* Composer */}
            <form
              onSubmit={handleSendText}
              className="p-3 border-t border-slate-200/70 dark:border-white/10 flex items-center gap-2 shrink-0"
            >
              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                aria-label="Attachments"
                onClick={() => {
                  setAttachOpen((o) => {
                    if (!o) soundEngine.playModalOpen();
                    else soundEngine.playModalClose();
                    return !o;
                  });
                }}
                className="w-10 h-10 rounded-full bg-slate-200/75 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
              >
                {attachOpen ? <X className="w-4 h-4" /> : <Paperclip className="w-4 h-4" />}
              </motion.button>

              {recording ? (
                <div className="flex-1 px-4 py-2.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-center justify-between">
                  <span>Recording voice note...</span>
                  <span className="font-mono tabular-nums">{recSeconds}s</span>
                </div>
              ) : (
                <input
                  type="text"
                  maxLength={2000}
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder="Message..."
                  className="flex-1 px-4 py-2.5 rounded-full bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
              )}

              {draft.trim() ? (
                <motion.button
                  whileTap={{ scale: 0.86 }}
                  type="submit"
                  aria-label="Send message"
                  className="w-10 h-10 rounded-full kidds-brand-gradient text-white flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </motion.button>
              ) : (
                <motion.button
                  whileTap={{ scale: 0.86 }}
                  type="button"
                  aria-label={recording ? 'Stop recording' : 'Record voice note'}
                  onClick={() => void handleToggleVoiceRecord()}
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                    recording
                      ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                      : 'bg-slate-200/75 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {recording ? <Square className="w-4 h-4 fill-white" /> : <Mic className="w-4 h-4" />}
                </motion.button>
              )}
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Pick a conversation
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">
              Select a friend or open Saved Notes to send messages, files, voice notes, live GPS locations, or start a call.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
