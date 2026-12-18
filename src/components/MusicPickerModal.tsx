import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Music,
  Play,
  Pause,
  Search,
  Upload,
  X,
  Check,
  Volume2,
} from 'lucide-react';
import { BUILT_IN_TRACKS, songPlayer, type BuiltInTrack } from '../lib/songLibrary';
import { soundEngine } from '../lib/soundEngine';

export interface SelectedSongDraft {
  songId?: string;
  songTitle: string;
  songArtist: string;
  songFile?: File;
  songUrl?: string;
  songStartSec?: number;
  songDurationSec?: number;
}

interface MusicPickerModalProps {
  open: boolean;
  selectedSong: SelectedSongDraft | null;
  onClose: () => void;
  onSelectSong: (song: SelectedSongDraft | null) => void;
}

const GENRES: Array<'All' | BuiltInTrack['genre']> = [
  'All',
  'Mood',
  'Pop',
  'R&B',
  'Chill',
  'Lo-Fi',
  'Electronic',
];

export function MusicPickerModal({
  open,
  selectedSong,
  onClose,
  onSelectSong,
}: MusicPickerModalProps) {
  const [queryText, setQueryText] = useState('');
  const [genre, setGenre] = useState<'All' | BuiltInTrack['genre']>('All');
  const [playingKey, setPlayingKey] = useState<string | null>(() => songPlayer.getActiveKey());
  const [customFile, setCustomFile] = useState<File | null>(null);
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [customArtist, setCustomArtist] = useState('My Audio');
  const [customDuration, setCustomDuration] = useState(30);
  const [startSec, setStartSec] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = songPlayer.subscribe(setPlayingKey);
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) {
      songPlayer.stop();
    }
  }, [open]);

  const filteredTracks = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return BUILT_IN_TRACKS.filter((t) => {
      if (genre !== 'All' && t.genre !== genre) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q)
      );
    });
  }, [queryText, genre]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    soundEngine.playFileAttach();
    const url = URL.createObjectURL(file);
    setCustomFile(file);
    setCustomUrl(url);
    const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    setCustomTitle(baseName.slice(0, 80) || 'Custom Song');
    setStartSec(0);

    const probe = new Audio(url);
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        setCustomDuration(Math.round(probe.duration));
      }
    };
  };

  const handleConfirmCustom = () => {
    if (!customFile || !customUrl) return;
    soundEngine.playSuccess();
    songPlayer.stop();
    onSelectSong({
      songTitle: customTitle.trim() || 'Custom Song',
      songArtist: customArtist.trim() || 'My Audio',
      songFile: customFile,
      songUrl: customUrl,
      songStartSec: startSec,
      songDurationSec: customDuration,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            songPlayer.stop();
            soundEngine.playModalClose();
            onClose();
          }}
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 70, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className="w-full max-w-md max-h-[84vh] rounded-t-[32px] sm:rounded-[32px] bg-[#0e0918]/95 border border-fuchsia-500/20 text-white shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl kidds-brand-gradient flex items-center justify-center shadow-lg shadow-fuchsia-500/25">
                  <Music className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold leading-tight">Add Music</h3>
                  <p className="text-[11px] text-fuchsia-200/70">Pick a soundtrack or upload your song</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  songPlayer.stop();
                  soundEngine.playModalClose();
                  onClose();
                }}
                aria-label="Close music picker"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search + Upload Own Song */}
            <div className="p-4 space-y-3 border-b border-white/10">
              <div className="relative">
                <Search className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Search tracks, genres, vibes..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white/8 border border-white/10 text-sm text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-fuchsia-500/18 hover:bg-fuchsia-500/28 border border-fuchsia-400/35 text-xs font-semibold text-fuchsia-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload MP3 / WAV / M4A
                </button>
                {selectedSong && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playDeleteTick();
                      songPlayer.stop();
                      onSelectSong(null);
                      onClose();
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-white/8 hover:bg-rose-500/25 text-xs font-semibold text-rose-200 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleUpload}
                  className="hidden"
                />
              </div>

              {customFile && customUrl && (
                <div className="rounded-2xl p-3 bg-white/8 border border-fuchsia-400/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          songPlayer.toggle({
                            key: 'custom-preview',
                            songUrl: customUrl,
                            startSec,
                          })
                        }
                        className="w-9 h-9 rounded-full kidds-brand-gradient flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        {playingKey === 'custom-preview' ? (
                          <Pause className="w-4 h-4 fill-white" />
                        ) : (
                          <Play className="w-4 h-4 fill-white ml-0.5" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1 space-y-1">
                        <input
                          type="text"
                          value={customTitle}
                          onChange={(e) => setCustomTitle(e.target.value)}
                          placeholder="Song title"
                          className="w-full bg-transparent text-xs font-semibold text-white focus:outline-none border-b border-white/15 pb-0.5"
                        />
                        <input
                          type="text"
                          value={customArtist}
                          onChange={(e) => setCustomArtist(e.target.value)}
                          placeholder="Artist name"
                          className="w-full bg-transparent text-[11px] text-white/65 focus:outline-none"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleConfirmCustom}
                      className="px-3 py-1.5 rounded-xl kidds-brand-gradient text-xs font-semibold cursor-pointer"
                    >
                      Use
                    </button>
                  </div>

                  {customDuration > 5 && (
                    <label className="block space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-white/65">
                        <span className="inline-flex items-center gap-1">
                          <Volume2 className="w-3 h-3" /> Start clip at
                        </span>
                        <span className="tabular-nums font-mono">{startSec}s / {customDuration}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, customDuration - 5)}
                        value={startSec}
                        onChange={(e) => setStartSec(Number(e.target.value))}
                        className="w-full accent-fuchsia-500"
                      />
                    </label>
                  )}
                </div>
              )}

              {/* Genre chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {GENRES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      setGenre(g);
                    }}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      genre === g
                        ? 'kidds-brand-gradient text-white shadow-sm'
                        : 'bg-white/8 text-white/70 hover:bg-white/15'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {/* Track list */}
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {filteredTracks.map((track) => {
                const isSelected = selectedSong?.songId === track.id;
                const isPlaying = playingKey === `picker-${track.id}`;
                return (
                  <div
                    key={track.id}
                    className={`p-2.5 rounded-2xl flex items-center gap-3 transition-colors ${
                      isSelected ? 'bg-fuchsia-500/20 border border-fuchsia-400/40' : 'hover:bg-white/8 border border-transparent'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTap();
                        songPlayer.toggle({ key: `picker-${track.id}`, songId: track.id });
                      }}
                      style={{ background: track.gradient }}
                      className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-md cursor-pointer"
                      aria-label={isPlaying ? `Pause ${track.title}` : `Preview ${track.title}`}
                    >
                      {isPlaying ? (
                        <Pause className="w-5 h-5 text-white fill-white" />
                      ) : (
                        <Play className="w-5 h-5 text-white fill-white ml-0.5" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-white truncate">{track.title}</div>
                      <div className="text-xs text-white/60 flex items-center gap-1.5 truncate">
                        <span>{track.artist}</span>
                        <span>·</span>
                        <span>{track.genre}</span>
                        <span>·</span>
                        <span className="tabular-nums">{track.bpm} BPM</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playSuccess();
                        songPlayer.stop();
                        onSelectSong({
                          songId: track.id,
                          songTitle: track.title,
                          songArtist: track.artist,
                          songStartSec: 0,
                          songDurationSec: track.durationSec,
                        });
                        onClose();
                      }}
                      className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        isSelected
                          ? 'bg-white text-[#09060f]'
                          : 'bg-white/12 hover:bg-fuchsia-500 text-white'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Added
                        </>
                      ) : (
                        'Use'
                      )}
                    </button>
                  </div>
                );
              })}

              {filteredTracks.length === 0 && (
                <p className="text-xs text-center text-white/55 py-8">
                  No matching tracks. Try uploading your own MP3 or WAV above.
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
