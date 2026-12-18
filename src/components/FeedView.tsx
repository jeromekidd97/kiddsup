import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  MessageCircle,
  Share2,
  Eye,
  Plus,
  Image as ImageIcon,
  MapPin,
  RefreshCw,
  Send,
  Trash2,
  X,
  Sparkles,
  Camera,
  Music,
  Play,
  Pause,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import type { Post, PostComment, SongAttachment, Story, UserProfile } from '../types';
import { Avatar } from './Avatar';
import { StoriesBar } from './StoriesBar';
import { MusicPickerModal, type SelectedSongDraft } from './MusicPickerModal';
import { db, formatRelativeTime } from '../lib/firebase';
import { findBuiltInTrack, songPlayer } from '../lib/songLibrary';
import { soundEngine } from '../lib/soundEngine';
import { uploadUniversalFile } from '../lib/storageService';

function PostMedia({
  mediaUrl,
  mediaType,
  alt,
  filterCss,
}: {
  mediaUrl: string;
  mediaType: 'image' | 'video' | 'text';
  alt: string;
  filterCss?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-full py-10 px-4 flex flex-col items-center justify-center gap-2 text-center bg-slate-100/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
        <ImageIcon className="w-6 h-6 opacity-60" />
        <span className="text-xs font-medium">
          Media unavailable — re-upload to sync across sessions
        </span>
      </div>
    );
  }

  if (mediaType === 'video') {
    return (
      <video
        src={mediaUrl}
        controls
        playsInline
        onError={() => setFailed(true)}
        style={filterCss ? { filter: filterCss } : undefined}
        className="w-full max-h-[460px] object-cover block"
      />
    );
  }

  return (
    <img
      src={mediaUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={filterCss ? { filter: filterCss } : undefined}
      className="w-full max-h-[460px] object-cover block"
    />
  );
}

function PostSongBar({
  post,
  playingKey,
}: {
  post: Post;
  playingKey: string | null;
}) {
  if (!post.songTitle) return null;
  const playKey = `post-${post.id}`;
  const isPlaying = playingKey === playKey;
  const track = findBuiltInTrack(post.songId);
  const bg =
    track?.gradient || 'linear-gradient(135deg, #061b10 0%, #15803d 55%, #84cc16 100%)';

  return (
    <div className="mx-3 mt-2.5 px-3 py-2 rounded-2xl bg-[#07160f] text-white border border-emerald-500/25 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => {
            soundEngine.playTap();
            songPlayer.toggle({
              key: playKey,
              songId: post.songId,
              songUrl: post.songUrl,
              startSec: post.songStartSec,
            });
          }}
          style={{ background: bg }}
          aria-label={isPlaying ? `Pause ${post.songTitle}` : `Play ${post.songTitle}`}
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-md cursor-pointer"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 text-white fill-white" />
          ) : (
            <Play className="w-4 h-4 text-white fill-white ml-0.5" />
          )}
        </button>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
            <Music className="w-3 h-3 text-emerald-300 shrink-0" />
            <span className="truncate">{post.songTitle}</span>
          </div>
          <div className="text-[11px] text-emerald-200/70 truncate">
            {post.songArtist || 'Kiddsup Sounds'}
          </div>
        </div>
      </div>

      <div className="flex items-end gap-[2.5px] h-4 pr-1 shrink-0" aria-hidden="true">
        {[0.5, 1, 0.7, 0.85].map((h, i) => (
          <span
            key={i}
            style={{
              height: isPlaying ? `${Math.round(h * 14)}px` : '4px',
              transitionDelay: `${i * 55}ms`,
            }}
            className={`w-[3px] rounded-full bg-gradient-to-t from-emerald-500 to-lime-300 transition-all duration-200 ${
              isPlaying ? 'animate-pulse' : 'opacity-45'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

interface FeedViewProps {
  profile: UserProfile;
  posts: Post[];
  stories: Story[];
  likedPostIds: Set<string>;
  onToggleLike: (post: Post) => Promise<void>;
  onAddComment: (post: Post, text: string) => Promise<void>;
  onSharePost: (post: Post) => Promise<void>;
  onCreatePost: (payload: {
    caption: string;
    mediaUrl?: string;
    mediaType: 'image' | 'video' | 'text';
    locationLabel?: string;
    filterCss?: string;
    filterName?: string;
    song?: SongAttachment;
  }) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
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
  onRefresh: () => Promise<void>;
  onOpenCamera: (mode: 'camera' | 'story') => void;
  composerOpenSignal: number;
}

export function FeedView({
  profile,
  posts,
  stories,
  likedPostIds,
  onToggleLike,
  onAddComment,
  onSharePost,
  onCreatePost,
  onDeletePost,
  onCreateStory,
  onViewStory,
  onDeleteStory,
  onRefresh,
  onOpenCamera,
  composerOpenSignal,
}: FeedViewProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [burstPostId, setBurstPostId] = useState<string | null>(null);
  const [commentPost, setCommentPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [selectedSong, setSelectedSong] = useState<SelectedSongDraft | null>(null);
  const [musicPickerOpen, setMusicPickerOpen] = useState(false);
  const [playingKey, setPlayingKey] = useState<string | null>(() => songPlayer.getActiveKey());
  const [posting, setPosting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = songPlayer.subscribe(setPlayingKey);
    return () => {
      unsub();
    };
  }, []);

  useEffect(() => {
    if (composerOpenSignal > 0) setComposerOpen(true);
  }, [composerOpenSignal]);

  useEffect(() => {
    if (!commentPost) {
      setComments([]);
      return;
    }
    const q = query(
      collection(db, 'posts', commentPost.id, 'comments'),
      where('postId', '==', commentPost.id),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PostComment);
        list.sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
        setComments(list);
      },
      (err) => console.warn('Comments listener warning:', err),
    );
    return unsub;
  }, [commentPost?.id]);

  const handleRefresh = async () => {
    soundEngine.playRefreshWhoosh();
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      window.setTimeout(() => setRefreshing(false), 450);
    }
  };

  const handleDoubleTap = async (post: Post) => {
    soundEngine.playLikePop();
    setBurstPostId(post.id);
    window.setTimeout(() => setBurstPostId((prev) => (prev === post.id ? null : prev)), 720);
    if (!likedPostIds.has(post.id)) {
      await onToggleLike(post);
    }
  };

  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !mediaFile && !selectedSong) return;
    setPosting(true);
    try {
      let mediaUrl: string | undefined;
      let mediaType: 'image' | 'video' | 'text' = 'text';
      if (mediaFile) {
        const res = await uploadUniversalFile(mediaFile, 'posts', profile.uid);
        mediaUrl = res.url;
        mediaType = mediaFile.type.startsWith('video/') ? 'video' : 'image';
      }
      let songAttachment: SongAttachment | undefined;
      if (selectedSong) {
        let songUrl = selectedSong.songUrl;
        if (selectedSong.songFile) {
          const uploadedSong = await uploadUniversalFile(selectedSong.songFile, 'audio', profile.uid);
          songUrl = uploadedSong.url;
        }
        songAttachment = {
          songId: selectedSong.songId,
          songTitle: selectedSong.songTitle,
          songArtist: selectedSong.songArtist,
          songUrl,
          songStartSec: selectedSong.songStartSec,
          songDurationSec: selectedSong.songDurationSec,
        };
      }
      await onCreatePost({
        caption: caption.trim().slice(0, 1200),
        mediaUrl,
        mediaType,
        locationLabel: locationLabel.trim().slice(0, 80) || undefined,
        song: songAttachment,
      });
      soundEngine.playStorySnap();
      setCaption('');
      setLocationLabel('');
      setMediaFile(null);
      setMediaPreview(null);
      setSelectedSong(null);
      setComposerOpen(false);
    } finally {
      setPosting(false);
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentPost || !commentText.trim()) return;
    const text = commentText.trim();
    setCommentText('');
    soundEngine.playMessageSend();
    await onAddComment(commentPost, text);
  };

  return (
    <div className="space-y-4 pb-24 lg:pb-10">
      {/* Header row with refresh + create post */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Home Feed
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Stories expire after 24 hours · Live updates
          </p>
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.9 }}
            type="button"
            onClick={() => {
              soundEngine.playModalOpen();
              onOpenCamera('camera');
            }}
            aria-label="Open camera studio"
            className="w-10 h-10 rounded-full liquid-glass flex items-center justify-center text-emerald-600 dark:text-emerald-300 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.9 }}
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh feed"
            className="w-10 h-10 rounded-full liquid-glass flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={() => {
              soundEngine.playModalOpen();
              setComposerOpen(true);
            }}
            className="min-h-[40px] px-4 rounded-full kidds-brand-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg shadow-emerald-600/25 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Post
          </motion.button>
        </div>
      </div>

      {/* Stories */}
      <StoriesBar
        profile={profile}
        stories={stories}
        onCreateStory={onCreateStory}
        onViewStory={onViewStory}
        onDeleteStory={onDeleteStory}
        onOpenCamera={() => onOpenCamera('story')}
      />

      {/* Honest Empty State — zero fake/starter posts */}
      {posts.length === 0 && (
        <div className="liquid-glass rounded-3xl p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl kidds-brand-gradient text-white flex items-center justify-center shadow-lg shadow-emerald-600/20">
            <Sparkles className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Nothing posted yet
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
              Only real posts from you and your friends appear here. Share your first photo, video, song, or update whenever you&apos;re ready.
            </p>
          </div>
          <div className="flex items-center justify-center pt-1">
            <motion.button
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={() => {
                soundEngine.playModalOpen();
                setComposerOpen(true);
              }}
              className="px-5 py-2.5 rounded-2xl kidds-brand-gradient text-white text-sm font-semibold shadow-lg shadow-emerald-600/20 cursor-pointer"
            >
              Create First Post
            </motion.button>
          </div>
        </div>
      )}

      {/* Feed Cards */}
      <div className="space-y-4">
        {posts.map((post) => {
          const liked = likedPostIds.has(post.id);
          return (
            <motion.article
              key={post.id}
              layout
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 250, damping: 24 }}
              className="liquid-glass rounded-3xl overflow-hidden"
            >
              {/* Post header */}
              <div className="flex items-center justify-between px-5 pt-4 pb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={post.authorAvatar} name={post.authorName} size="sm" storyRing />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {post.authorName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                      <span>@{post.authorUsername}</span>
                      <span>·</span>
                      <span>{formatRelativeTime(post.createdAt?.toDate?.())}</span>
                      {post.locationLabel && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {post.locationLabel}
                          </span>
                        </>
                      )}
                      {post.filterName && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-600 dark:text-emerald-300 truncate">
                            {post.filterName}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {post.authorId === profile.uid && (
                  <button
                    type="button"
                    aria-label="Delete post"
                    onClick={() => onDeletePost(post.id)}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Media with bouncy double-tap heart */}
              {post.mediaUrl && (
                <div
                  onDoubleClick={() => handleDoubleTap(post)}
                  className="relative mx-3 rounded-2xl overflow-hidden bg-slate-200/60 dark:bg-slate-800/50 cursor-pointer select-none"
                >
                  <PostMedia
                    mediaUrl={post.mediaUrl}
                    mediaType={post.mediaType}
                    alt={post.caption || 'Feed post media'}
                    filterCss={post.filterCss}
                  />
                  <AnimatePresence>
                    {burstPostId === post.id && (
                      <motion.div
                        initial={{ scale: 0.2, opacity: 0 }}
                        animate={{ scale: [0.4, 1.35, 1.1], opacity: [0, 1, 0] }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 flex items-center justify-center pointer-events-none"
                      >
                        <Heart className="w-24 h-24 fill-rose-500 text-white drop-shadow-2xl" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Attached Song Bar */}
              <PostSongBar post={post} playingKey={playingKey} />

              {/* Caption */}
              {post.caption && (
                <div
                  onDoubleClick={() => handleDoubleTap(post)}
                  className="px-5 pt-3.5 text-[15px] leading-relaxed text-slate-800 dark:text-slate-100"
                >
                  {post.caption}
                </div>
              )}

              {/* Actions bar */}
              <div className="flex items-center justify-between px-4 py-3 mt-1">
                <div className="flex items-center gap-1">
                  <motion.button
                    whileTap={{ scale: 0.78 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 14 }}
                    type="button"
                    onClick={() => {
                      if (liked) soundEngine.playUnlike();
                      else soundEngine.playLikePop();
                      void onToggleLike(post);
                    }}
                    className={`min-h-[40px] px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      liked
                        ? 'text-rose-500 bg-rose-500/10'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${liked ? 'fill-rose-500' : ''}`} />
                    <span className="tabular-nums">{post.likesCount}</span>
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    type="button"
                    onClick={() => {
                      soundEngine.playModalOpen();
                      setCommentPost(post);
                    }}
                    className="min-h-[40px] px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span className="tabular-nums">{post.commentsCount}</span>
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    type="button"
                    onClick={() => {
                      soundEngine.playShareChime();
                      void onSharePost(post);
                    }}
                    className="min-h-[40px] px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span className="tabular-nums">{post.sharesCount}</span>
                  </motion.button>
                </div>

                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums pr-1">
                  <Eye className="w-3.5 h-3.5" />
                  {post.viewsCount}
                </span>
              </div>
            </motion.article>
          );
        })}
      </div>

      {/* Create Post Modal */}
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
              onSubmit={handleSubmitPost}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.92, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.94, y: 12, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 24 }}
              className="liquid-glass-strong rounded-[32px] w-full max-w-lg p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Share a moment
                </h3>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-200/60 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <textarea
                rows={4}
                maxLength={1200}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="What's happening in Uganda right now?"
                className="w-full rounded-2xl p-4 bg-white/75 dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              />

              {mediaPreview && (
                <div className="relative rounded-2xl overflow-hidden max-h-60 bg-slate-200 dark:bg-slate-800">
                  {mediaFile?.type.startsWith('video/') ? (
                    <video src={mediaPreview} controls className="w-full max-h-60 object-cover" />
                  ) : (
                    <img src={mediaPreview} alt="Upload preview" className="w-full max-h-60 object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMediaFile(null);
                      setMediaPreview(null);
                    }}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setComposerOpen(false);
                    soundEngine.playModalOpen();
                    onOpenCamera('camera');
                  }}
                  className="px-3.5 py-2 rounded-xl kidds-brand-gradient text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Camera
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-slate-200/75 dark:bg-white/10 text-xs font-semibold text-slate-800 dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                  Photo / Video
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playModalOpen();
                    setMusicPickerOpen(true);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    selectedSong
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 border border-emerald-400/40'
                      : 'bg-slate-200/75 dark:bg-white/10 text-slate-800 dark:text-white'
                  }`}
                >
                  <Music className="w-4 h-4" />
                  {selectedSong ? selectedSong.songTitle : 'Add Song'}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setMediaFile(f);
                      setMediaPreview(URL.createObjectURL(f));
                    }
                  }}
                  className="hidden"
                />
                <div className="relative flex-1 min-w-[160px]">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={80}
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="Add location (e.g. Kampala)"
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/75 dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {selectedSong && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#07160f] text-white border border-emerald-500/30">
                  <div className="flex items-center gap-2 min-w-0">
                    <Music className="w-4 h-4 text-emerald-300 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{selectedSong.songTitle}</div>
                      <div className="text-[10px] text-emerald-200/70 truncate">{selectedSong.songArtist}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSong(null)}
                    aria-label="Remove song"
                    className="w-7 h-7 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <motion.button
                whileTap={{ scale: 0.96 }}
                type="submit"
                disabled={posting || (!caption.trim() && !mediaFile && !selectedSong)}
                className="w-full min-h-[48px] rounded-2xl kidds-brand-gradient text-white text-sm font-semibold shadow-lg shadow-emerald-600/25 disabled:opacity-50 cursor-pointer"
              >
                {posting ? 'Publishing...' : 'Publish Post'}
              </motion.button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Comments Sheet Modal */}
      <AnimatePresence>
        {commentPost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setCommentPost(null)}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              className="liquid-glass-strong rounded-t-[32px] sm:rounded-[32px] w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/70 dark:border-white/10">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Comments
                </h3>
                <button
                  type="button"
                  onClick={() => setCommentPost(null)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-200/60 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {comments.length === 0 ? (
                  <p className="text-sm text-center text-slate-500 dark:text-slate-400 py-8">
                    No comments yet. Start the conversation!
                  </p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="flex items-start gap-3">
                      <Avatar src={c.authorAvatar} name={c.authorName} size="xs" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-white">{c.authorName}</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {formatRelativeTime(c.createdAt?.toDate?.())}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-200 mt-0.5 leading-snug">
                          {c.text}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSendComment}
                className="p-3.5 border-t border-slate-200/70 dark:border-white/10 flex items-center gap-2"
              >
                <input
                  type="text"
                  maxLength={500}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 px-4 py-2.5 rounded-full bg-white/80 dark:bg-slate-900/75 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <motion.button
                  whileTap={{ scale: 0.88 }}
                  type="submit"
                  disabled={!commentText.trim()}
                  className="w-10 h-10 rounded-full kidds-brand-gradient text-white flex items-center justify-center disabled:opacity-45 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </motion.button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Music Picker for Post Composer */}
      <MusicPickerModal
        open={musicPickerOpen}
        selectedSong={selectedSong}
        onClose={() => setMusicPickerOpen(false)}
        onSelectSong={setSelectedSong}
      />
    </div>
  );
}
