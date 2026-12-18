import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Image as ImageIcon, Send, Eye, Trash2, Clock, Camera, Music, Play, Pause } from 'lucide-react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import type { SongAttachment, Story, StoryViewer, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { STORY_GRADIENTS } from '../lib/mediaAssets';
import { db, formatRelativeTime } from '../lib/firebase';
import { songPlayer } from '../lib/songLibrary';
import { soundEngine } from '../lib/soundEngine';
import { uploadUniversalFile } from '../lib/storageService';

interface StoriesBarProps {
  profile: UserProfile;
  stories: Story[];
  onCreateStory: (payload: {
    mediaUrl?: string;
    mediaType: 'image' | 'video' | 'text';
    caption: string;
    bgGradient?: string;
    stickers?: string[];
    filterCss?: string;
    filterName?: string;
    song?: SongAttachment;
  }) => Promise<void>;
  onViewStory: (story: Story) => void;
  onDeleteStory: (storyId: string) => Promise<void>;
  onOpenCamera?: () => void;
}

const STICKER_CHOICES = ['🍃', '✨', '🔥', '🇺🇬', '💛', '🎧', '☕', '🎉'];

export function StoriesBar({
  profile,
  stories,
  onCreateStory,
  onViewStory,
  onDeleteStory,
  onOpenCamera,
}: StoriesBarProps) {
  const [playingKey, setPlayingKey] = useState<string | null>(() => songPlayer.getActiveKey());
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [viewersSheetOpen, setViewersSheetOpen] = useState(false);
  const [storyViewers, setStoryViewers] = useState<StoryViewer[]>([]);
  const [loadingViewers, setLoadingViewers] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [gradientIdx, setGradientIdx] = useState(0);
  const [selectedStickers, setSelectedStickers] = useState<string[]>(['🍃']);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewedIdsRef = useRef<Set<string>>(new Set());

  const activeStories = stories.filter((s) => {
    const exp = s.expiresAt?.toDate ? s.expiresAt.toDate().getTime() : Date.now() + 3600000;
    return exp > Date.now();
  });

  const activeStory = viewerIndex !== null ? activeStories[viewerIndex] : null;
  const isMyActiveStory = Boolean(activeStory && activeStory.authorId === profile.uid);

  useEffect(() => {
    const unsub = songPlayer.subscribe(setPlayingKey);
    return unsub;
  }, []);

  // Live author-only viewers subscription
  useEffect(() => {
    if (!activeStory || activeStory.authorId !== profile.uid) {
      setStoryViewers([]);
      setViewersSheetOpen(false);
      setLoadingViewers(false);
      return;
    }
    setLoadingViewers(true);
    const unsub = onSnapshot(
      query(collection(db, 'stories', activeStory.id, 'viewers'), limit(200)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as StoryViewer);
        list.sort(
          (a, b) =>
            (b.viewedAt?.toMillis?.() || 0) - (a.viewedAt?.toMillis?.() || 0),
        );
        setStoryViewers(list);
        setLoadingViewers(false);
      },
      (err) => {
        console.warn('Story viewers listener warning:', err);
        setLoadingViewers(false);
      },
    );
    return unsub;
  }, [activeStory?.id, activeStory?.authorId, profile.uid]);

  // Trigger view tracking once per session when advancing into someone else's story
  useEffect(() => {
    if (!activeStory) return;
    if (activeStory.authorId === profile.uid) return;
    if (viewedIdsRef.current.has(activeStory.id)) return;
    viewedIdsRef.current.add(activeStory.id);
    onViewStory(activeStory);
  }, [activeStory?.id, activeStory?.authorId, profile.uid, onViewStory]);

  useEffect(() => {
    if (!activeStory) {
      songPlayer.stop();
      setViewersSheetOpen(false);
      return;
    }
    if (viewersSheetOpen) return;
    setProgress(0);
    const start = Date.now();
    const duration = 6000;
    const id = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - start) / duration) * 100);
      setProgress(pct);
      if (pct >= 100) {
        if (viewerIndex !== null && viewerIndex < activeStories.length - 1) {
          setViewerIndex(viewerIndex + 1);
        } else {
          setViewerIndex(null);
        }
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [activeStory?.id, viewerIndex, activeStories.length, viewersSheetOpen]);

  const handleOpenViewer = (idx: number) => {
    soundEngine.playModalOpen();
    setViewersSheetOpen(false);
    setViewerIndex(idx);
  };

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleToggleSticker = (emoji: string) => {
    soundEngine.playTap();
    setSelectedStickers((prev) =>
      prev.includes(emoji) ? prev.filter((x) => x !== emoji) : prev.length < 4 ? [...prev, emoji] : prev,
    );
  };

  const handlePostStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !uploadFile) return;
    setPosting(true);
    try {
      let mediaUrl: string | undefined;
      let mediaType: 'image' | 'video' | 'text' = 'text';
      if (uploadFile) {
        const res = await uploadUniversalFile(uploadFile, 'stories', profile.uid);
        mediaUrl = res.url;
        mediaType = uploadFile.type.startsWith('video/') ? 'video' : 'image';
      }
      await onCreateStory({
        mediaUrl,
        mediaType,
        caption: caption.trim().slice(0, 220),
        bgGradient: STORY_GRADIENTS[gradientIdx],
        stickers: selectedStickers,
      });
      soundEngine.playStorySnap();
      setComposerOpen(false);
      setCaption('');
      setUploadFile(null);
      setPreviewUrl(null);
      setSelectedStickers(['✨']);
    } finally {
      setPosting(false);
    }
  };

  return (
    <>
      <section className="liquid-glass rounded-3xl px-4 py-4 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-4">
          {/* Add Story button */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => {
              soundEngine.playModalOpen();
              setComposerOpen(true);
            }}
            className="flex flex-col items-center gap-2 shrink-0 w-[72px] cursor-pointer"
          >
            <div className="relative">
              <Avatar src={profile.avatarUrl} name={profile.displayName} size="lg" />
              <span className="absolute -bottom-0.5 -right-0.5 z-10 w-6 h-6 rounded-full kidds-brand-gradient text-white flex items-center justify-center border-2 border-white dark:border-slate-950 shadow-md">
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
              </span>
            </div>
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate w-full text-center leading-tight">
              Your story
            </span>
          </motion.button>

          {activeStories.map((story, idx) => (
            <motion.button
              key={story.id}
              type="button"
              whileHover={{ scale: 1.06, y: -2 }}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 360, damping: 18 }}
              onClick={() => handleOpenViewer(idx)}
              className="flex flex-col items-center gap-2 shrink-0 w-[72px] cursor-pointer"
            >
              <Avatar
                src={story.authorAvatar}
                name={story.authorName}
                size="lg"
                storyRing
              />
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate w-full text-center leading-tight">
                {story.authorId === profile.uid ? 'You' : story.authorName.split(' ')[0]}
              </span>
            </motion.button>
          ))}

          {activeStories.length === 0 && (
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 pr-2 leading-relaxed">
              No active 24-hour stories yet. Tap{' '}
              <span className="font-semibold text-slate-900 dark:text-white">Your story</span> to
              share a photo, video, or note.
            </div>
          )}
        </div>
      </section>

      {/* Story Composer Modal */}
      <AnimatePresence>
        {composerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setComposerOpen(false)}
          >
            <motion.form
              onSubmit={handlePostStory}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.9, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, y: 16, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 22 }}
              className="liquid-glass-strong rounded-[32px] w-full max-w-sm overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/70 dark:border-white/10">
                <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                  New 24h story
                </span>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-200/60 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Story preview canvas */}
              <div
                style={{ background: STORY_GRADIENTS[gradientIdx] }}
                className="relative aspect-[9/12] max-h-[340px] w-full flex flex-col items-center justify-center p-6 text-white overflow-hidden"
              >
                {previewUrl && uploadFile?.type.startsWith('video/') ? (
                  <video
                    src={previewUrl}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Story preview"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : null}
                {previewUrl && <div className="absolute inset-0 bg-black/25" />}

                {/* Stickers */}
                {selectedStickers.length > 0 && (
                  <div className="relative z-10 flex items-center gap-2 mb-3 text-3xl drop-shadow-md">
                    {selectedStickers.map((emoji) => (
                      <span key={emoji}>{emoji}</span>
                    ))}
                  </div>
                )}

                <textarea
                  rows={3}
                  maxLength={220}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write a story caption..."
                  className="relative z-10 w-full bg-black/20 backdrop-blur-md rounded-2xl px-4 py-3 text-center text-white placeholder:text-white/75 text-base font-medium border border-white/25 focus:outline-none focus:ring-2 focus:ring-white/60 resize-none"
                />
              </div>

              <div className="p-4 space-y-3">
                {/* Gradient & Upload */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {STORY_GRADIENTS.map((grad, idx) => (
                      <button
                        key={grad}
                        type="button"
                        onClick={() => setGradientIdx(idx)}
                        style={{ background: grad }}
                        aria-label={`Gradient ${idx + 1}`}
                        className={`w-7 h-7 rounded-full transition-transform ${
                          gradientIdx === idx ? 'scale-110 ring-2 ring-emerald-400 ring-offset-2 dark:ring-offset-slate-900' : ''
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {onOpenCamera && (
                      <button
                        type="button"
                        onClick={() => {
                          setComposerOpen(false);
                          soundEngine.playModalOpen();
                          onOpenCamera();
                        }}
                        className="px-2.5 py-1.5 rounded-xl kidds-brand-gradient text-xs font-semibold text-white inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Cam
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-slate-200/80 dark:bg-white/10 text-xs font-semibold text-slate-800 dark:text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      {uploadFile ? 'Change' : 'Media'}
                    </button>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/*"
                    onChange={handlePickFile}
                    className="hidden"
                  />
                </div>

                {/* Stickers */}
                <div className="flex items-center justify-between gap-1">
                  {STICKER_CHOICES.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleToggleSticker(emoji)}
                      className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center transition-all ${
                        selectedStickers.includes(emoji)
                          ? 'bg-emerald-500/20 ring-1 ring-emerald-400 scale-105'
                          : 'hover:bg-slate-200/60 dark:hover:bg-white/10'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="submit"
                  disabled={posting || (!caption.trim() && !uploadFile)}
                  className="w-full min-h-[46px] rounded-2xl kidds-brand-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  {posting ? 'Sharing story...' : 'Share to Story (24h)'}
                </motion.button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Story Viewer */}
      <AnimatePresence>
        {activeStory && viewerIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-xl flex items-center justify-center p-4"
            onClick={() => setViewerIndex(null)}
          >
            <motion.div
              key={activeStory.id}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.88, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 24 }}
              style={{ background: activeStory.bgGradient || STORY_GRADIENTS[0] }}
              className="relative w-full max-w-sm h-[82vh] max-h-[680px] rounded-[32px] overflow-hidden shadow-2xl flex flex-col justify-between text-white border border-white/15"
            >
              {activeStory.mediaUrl && activeStory.mediaType === 'video' ? (
                <video
                  src={activeStory.mediaUrl}
                  autoPlay
                  playsInline
                  loop
                  style={activeStory.filterCss ? { filter: activeStory.filterCss } : undefined}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : activeStory.mediaUrl ? (
                <img
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption || 'Story'}
                  referrerPolicy="no-referrer"
                  style={activeStory.filterCss ? { filter: activeStory.filterCss } : undefined}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/75" />

              {/* Progress + header */}
              <div className="relative z-10 p-4 space-y-3">
                <div className="flex gap-1">
                  {activeStories.map((s, i) => (
                    <div key={s.id} className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden">
                      <div
                        className="h-full bg-white rounded-full transition-[width] duration-75"
                        style={{
                          width: i < viewerIndex ? '100%' : i === viewerIndex ? `${progress}%` : '0%',
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar src={activeStory.authorAvatar} name={activeStory.authorName} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{activeStory.authorName}</div>
                      <div className="text-[11px] text-white/80 flex items-center gap-1.5">
                        <span>@{activeStory.authorUsername}</span>
                        <span>·</span>
                        <span>{formatRelativeTime(activeStory.createdAt?.toDate?.())}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {activeStory.authorId === profile.uid && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteStory(activeStory.id);
                          setViewerIndex(null);
                        }}
                        aria-label="Delete story"
                        className="w-9 h-9 rounded-full bg-black/30 flex items-center justify-center hover:bg-rose-500/80 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewerIndex(null)}
                      aria-label="Close story"
                      className="w-9 h-9 rounded-full bg-black/30 flex items-center justify-center hover:bg-black/50 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Tap left/right regions */}
              <div className="absolute inset-y-20 inset-x-0 z-10 flex">
                <button
                  type="button"
                  aria-label="Previous story"
                  onClick={() => setViewerIndex(Math.max(0, viewerIndex - 1))}
                  className="flex-1 h-full"
                />
                <button
                  type="button"
                  aria-label="Next story"
                  onClick={() =>
                    setViewerIndex(viewerIndex < activeStories.length - 1 ? viewerIndex + 1 : null)
                  }
                  className="flex-1 h-full"
                />
              </div>

              {/* Bottom caption + stickers + song + views */}
              <div className="relative z-20 p-5 space-y-3">
                {activeStory.songTitle && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      songPlayer.toggle({
                        key: `story-${activeStory.id}`,
                        songId: activeStory.songId,
                        songUrl: activeStory.songUrl,
                      });
                    }}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-emerald-400/35 text-xs font-semibold text-white cursor-pointer"
                  >
                    {playingKey === `story-${activeStory.id}` ? (
                      <Pause className="w-3.5 h-3.5 text-emerald-300 fill-emerald-300" />
                    ) : (
                      <Play className="w-3.5 h-3.5 text-emerald-300 fill-emerald-300" />
                    )}
                    <Music className="w-3 h-3 text-emerald-300" />
                    <span className="truncate max-w-[160px]">{activeStory.songTitle}</span>
                  </button>
                )}
                {activeStory.stickers && activeStory.stickers.length > 0 && (
                  <div className="flex items-center gap-2 text-3xl pointer-events-none">
                    {activeStory.stickers.map((s) => (
                      <span key={s}>{s}</span>
                    ))}
                  </div>
                )}
                {activeStory.caption && (
                  <p className="text-base font-medium leading-snug drop-shadow-sm pointer-events-none">{activeStory.caption}</p>
                )}
                <div className="flex items-center justify-between text-xs text-white/85 pt-1">
                  {isMyActiveStory ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playModalOpen();
                        setViewersSheetOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/25 hover:bg-black/65 transition-colors tabular-nums font-semibold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-emerald-300" />
                      <span>
                        {storyViewers.length || activeStory.viewsCount}{' '}
                        {(storyViewers.length || activeStory.viewsCount) === 1 ? 'viewer' : 'viewers'}
                      </span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 tabular-nums pointer-events-none">
                      <Eye className="w-3.5 h-3.5" />
                      {activeStory.viewsCount} views
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 pointer-events-none">
                    <Clock className="w-3.5 h-3.5" />
                    Expires in 24h
                  </span>
                </div>
              </div>

              {/* Author-only Viewed By Sheet */}
              <AnimatePresence>
                {isMyActiveStory && viewersSheetOpen && (
                  <motion.div
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-x-0 bottom-0 z-30 max-h-[65%] rounded-t-[28px] bg-slate-950/92 backdrop-blur-2xl border-t border-white/15 flex flex-col text-white"
                  >
                    <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 text-emerald-400" />
                        <span className="font-display text-sm font-bold">
                          Viewed by ({storyViewers.length})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setViewersSheetOpen(false)}
                        aria-label="Close viewers list"
                        className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                      {loadingViewers ? (
                        <p className="text-xs text-center text-white/60 py-6">
                          Loading viewers...
                        </p>
                      ) : storyViewers.length === 0 ? (
                        <p className="text-xs text-center text-white/65 py-6">
                          No one else has viewed your story yet. When friends open it, they will appear here.
                        </p>
                      ) : (
                        storyViewers.map((v) => (
                          <div
                            key={v.viewerId}
                            className="flex items-center justify-between gap-3 px-2 py-1.5 rounded-2xl bg-white/5"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar src={v.avatarUrl} name={v.displayName} size="sm" />
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-white truncate">
                                  {v.displayName}
                                </div>
                                <div className="text-xs text-white/65 truncate">
                                  @{v.username}
                                </div>
                              </div>
                            </div>
                            <span className="text-[11px] text-white/55 shrink-0">
                              {formatRelativeTime(v.viewedAt?.toDate?.())}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
