import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  Video,
  X,
  RefreshCw,
  Zap,
  ZapOff,
  Timer,
  Grid3x3,
  Image as ImageIcon,
  Sliders,
  Type,
  Smile,
  Music,
  Download,
  Send,
  RotateCw,
  FlipHorizontal,
  Check,
  Sparkles,
  Package,
  MapPin,
  Square,
  RotateCcw,
  Crop,
  Play,
  Pause,
} from 'lucide-react';
import {
  BUILTIN_FILTERS,
  DEFAULT_ADJUSTMENTS,
  DOWNLOADABLE_FILTER_PACKS,
  buildFilterCss,
  computeVignetteStrength,
  downloadFilterPackPresetFile,
  getAvailableFilters,
  getDownloadedPackIds,
  renderEditedImageBlob,
  renderEditedVideoBlob,
  saveDownloadedPackIds,
  triggerFileDownload,
  type AspectPreset,
  type FilterAdjustments,
  type FilterCategory,
  type FilterPreset,
  type TextOverlayPos,
  type TextOverlayStyle,
} from '../lib/filters';
import { songPlayer } from '../lib/songLibrary';
import { soundEngine } from '../lib/soundEngine';
import { uploadUniversalFile } from '../lib/storageService';
import { MusicPickerModal, type SelectedSongDraft } from './MusicPickerModal';

export interface CameraPublishResult {
  caption: string;
  locationLabel?: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  filterCss?: string;
  filterName?: string;
  song?: {
    songId?: string;
    songTitle: string;
    songArtist: string;
    songUrl?: string;
    songStartSec?: number;
    songDurationSec?: number;
  };
  stickers?: string[];
}

interface CameraStudioProps {
  open: boolean;
  initialMode?: 'camera' | 'story';
  uid: string;
  onClose: () => void;
  onPublishPost: (payload: CameraPublishResult) => Promise<void>;
  onPublishStory: (payload: CameraPublishResult) => Promise<void>;
  onToast: (msg: string) => void;
}

const FILTER_CATEGORIES: FilterCategory[] = [
  'All',
  'Portrait',
  'Film',
  'Mood',
  'Vibrant',
  'B&W',
  'Retro',
  'Downloaded',
];

const ASPECT_OPTIONS: AspectPreset[] = ['original', '1:1', '4:5', '9:16', '16:9'];
const TEXT_COLORS = ['#ffffff', '#09060f', '#f472b6', '#c084fc', '#fb7185', '#fde047', '#67e8f9'];
const STICKER_CHOICES = ['✨', '💜', '🩷', '🔥', '🎧', '🌙', '📸', '🥂', '💫', '🖤', '🦋', '🎉'];

type EditorTab = 'filters' | 'adjust' | 'text' | 'stickers' | 'music';

export function CameraStudio({
  open,
  initialMode = 'camera',
  uid,
  onClose,
  onPublishPost,
  onPublishStory,
  onToast,
}: CameraStudioProps) {
  const [stage, setStage] = useState<'camera' | 'edit'>('camera');
  const [captureMode, setCaptureMode] = useState<'photo' | 'video'>('photo');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [flashOn, setFlashOn] = useState(false);
  const [flashPulse, setFlashPulse] = useState(false);
  const [timerSec, setTimerSec] = useState<0 | 3 | 10>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [gridOn, setGridOn] = useState(false);
  const [zoom, setZoom] = useState(1);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);

  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaBlob, setMediaBlob] = useState<Blob | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');

  // Editor state
  const [editorTab, setEditorTab] = useState<EditorTab>('filters');
  const [category, setCategory] = useState<FilterCategory>('All');
  const [downloadedPackIds, setDownloadedPackIds] = useState<string[]>(() => getDownloadedPackIds());
  const [packDrawerOpen, setPackDrawerOpen] = useState(false);
  const [downloadingPackId, setDownloadingPackId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState(0);

  const [activeFilter, setActiveFilter] = useState<FilterPreset>(BUILTIN_FILTERS[0]);
  const [intensity, setIntensity] = useState(100);
  const [adjustments, setAdjustments] = useState<FilterAdjustments>({ ...DEFAULT_ADJUSTMENTS });
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [aspect, setAspect] = useState<AspectPreset>('original');

  const [textOverlay, setTextOverlay] = useState('');
  const [textColor, setTextColor] = useState('#ffffff');
  const [textStyle, setTextStyle] = useState<TextOverlayStyle>('classic');
  const [textPos, setTextPos] = useState<TextOverlayPos>('bottom');
  const [stickers, setStickers] = useState<string[]>([]);

  const [selectedSong, setSelectedSong] = useState<SelectedSongDraft | null>(null);
  const [musicOpen, setMusicOpen] = useState(false);
  const [playingKey, setPlayingKey] = useState<string | null>(() => songPlayer.getActiveKey());

  const [caption, setCaption] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [publishing, setPublishing] = useState<'post' | 'story' | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<BlobPart[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const allFilters = useMemo(() => getAvailableFilters(downloadedPackIds), [downloadedPackIds]);

  const visibleFilters = useMemo(() => {
    if (category === 'All') return allFilters;
    if (category === 'Downloaded') return allFilters.filter((f) => Boolean(f.packId));
    return allFilters.filter((f) => f.category === category);
  }, [allFilters, category]);

  const filterCss = useMemo(
    () => buildFilterCss(activeFilter, adjustments, intensity),
    [activeFilter, adjustments, intensity],
  );
  const vignetteStrength = useMemo(
    () => computeVignetteStrength(activeFilter, adjustments, intensity),
    [activeFilter, adjustments, intensity],
  );

  useEffect(() => {
    const unsub = songPlayer.subscribe(setPlayingKey);
    return unsub;
  }, []);

  const stopCamera = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setRecording(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera is not supported on this device or browser. You can import a photo or video below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: captureMode === 'video',
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      // Attempt hardware torch when supported on mobile rear cameras
      if (flashOn && facingMode === 'environment') {
        const track = stream.getVideoTracks()[0];
        if (track && 'applyConstraints' in track) {
          track.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] }).catch(() => {});
        }
      }
    } catch {
      setCameraError('Camera access was blocked or unavailable. Tap Import Media to edit any photo or video.');
    }
  }, [facingMode, captureMode, flashOn, stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      songPlayer.stop();
      return;
    }
    if (stage === 'camera') {
      void startCamera();
    } else {
      stopCamera();
    }
    return () => {
      if (stage === 'camera') stopCamera();
    };
  }, [open, stage, facingMode, captureMode, startCamera, stopCamera]);

  const resetEditor = () => {
    setActiveFilter(BUILTIN_FILTERS[0]);
    setIntensity(100);
    setAdjustments({ ...DEFAULT_ADJUSTMENTS });
    setRotateDeg(0);
    setFlipX(false);
    setAspect('original');
    setTextOverlay('');
    setStickers([]);
    setSelectedSong(null);
    setCaption('');
    setLocationLabel('');
    setEditorTab('filters');
  };

  const capturePhotoNow = () => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) return;

    if (flashOn) {
      setFlashPulse(true);
      window.setTimeout(() => setFlashPulse(false), 180);
    }
    soundEngine.playShutter();

    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    // Apply digital zoom crop
    const sw = vid.videoWidth / zoom;
    const sh = vid.videoHeight / zoom;
    const sx = (vid.videoWidth - sw) / 2;
    const sy = (vid.videoHeight - sh) / 2;
    ctx.drawImage(vid, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        setMediaBlob(blob);
        setMediaUrl(url);
        setMediaType('image');
        setStage('edit');
        stopCamera();
      },
      'image/jpeg',
      0.94,
    );
  };

  const startVideoRecording = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      onToast('Video recording is not supported in this browser.');
      return;
    }
    soundEngine.playRecordStart();
    recordChunksRef.current = [];
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) recordChunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recordChunksRef.current, { type: mime });
      const url = URL.createObjectURL(blob);
      setMediaBlob(blob);
      setMediaUrl(url);
      setMediaType('video');
      setStage('edit');
      setRecording(false);
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      soundEngine.playRecordStop();
    };
    recorderRef.current = recorder;
    recorder.start(100);
    setRecording(true);
    setRecordElapsed(0);
    recordTimerRef.current = window.setInterval(() => {
      setRecordElapsed((prev) => {
        if (prev >= 59) {
          recorder.stop();
          return 60;
        }
        return prev + 1;
      });
    }, 1000);
  };

  const handleShutter = () => {
    if (captureMode === 'video' && recording) {
      recorderRef.current?.stop();
      return;
    }
    if (countdown !== null) return;

    const trigger = () => {
      if (captureMode === 'photo') capturePhotoNow();
      else startVideoRecording();
    };

    if (timerSec > 0) {
      let left = timerSec;
      setCountdown(left);
      soundEngine.playCountdownBeep(false);
      const id = window.setInterval(() => {
        left -= 1;
        if (left <= 0) {
          window.clearInterval(id);
          setCountdown(null);
          soundEngine.playCountdownBeep(true);
          trigger();
        } else {
          setCountdown(left);
          soundEngine.playCountdownBeep(false);
        }
      }, 1000);
    } else {
      trigger();
    }
  };

  const handlePickGallery = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    soundEngine.playFileAttach();
    const url = URL.createObjectURL(file);
    setMediaBlob(file);
    setMediaUrl(url);
    setMediaType(file.type.startsWith('video/') ? 'video' : 'image');
    resetEditor();
    setStage('edit');
    stopCamera();
  };

  const handleDownloadPack = (packId: string) => {
    if (downloadedPackIds.includes(packId)) return;
    setDownloadingPackId(packId);
    setDownloadProgress(20);
    soundEngine.playTap();
    window.setTimeout(() => setDownloadProgress(62), 180);
    window.setTimeout(() => setDownloadProgress(92), 360);
    window.setTimeout(() => {
      const next = [...downloadedPackIds, packId];
      setDownloadedPackIds(next);
      saveDownloadedPackIds(next);
      setDownloadingPackId(null);
      setDownloadProgress(0);
      soundEngine.playDownloadDone();
      onToast('Filter pack downloaded! Find it under Downloaded.');
    }, 540);
  };

  const handleDownloadEdited = async () => {
    if (!mediaUrl) return;
    setExporting(true);
    setExportPct(10);
    try {
      const options = {
        filterCss,
        vignette: vignetteStrength,
        rotateDeg,
        flipX,
        aspect,
        textOverlay,
        textColor,
        textStyle,
        textPos,
        stickers,
      };
      if (mediaType === 'image') {
        const blob = await renderEditedImageBlob(mediaUrl, options, 'image/png');
        triggerFileDownload(blob, `kiddsup-${activeFilter.id}-${Date.now()}.png`);
        soundEngine.playDownloadDone();
        onToast('Edited photo downloaded');
      } else {
        try {
          const { blob, ext } = await renderEditedVideoBlob(mediaUrl, options, setExportPct);
          triggerFileDownload(blob, `kiddsup-${activeFilter.id}-${Date.now()}.${ext}`);
          soundEngine.playDownloadDone();
          onToast('Filtered video downloaded');
        } catch {
          if (mediaBlob) {
            triggerFileDownload(mediaBlob, `kiddsup-video-${Date.now()}.webm`);
            soundEngine.playDownloadDone();
            onToast('Video downloaded (original encoding)');
          }
        }
      }
    } finally {
      setExporting(false);
      setExportPct(0);
    }
  };

  const buildPublishPayload = async (): Promise<CameraPublishResult | null> => {
    if (!mediaUrl) return null;
    let finalBlob: Blob | null = mediaBlob;
    let appliedFilterCss: string | undefined = filterCss !== 'none' ? filterCss : undefined;
    let finalExt = mediaType === 'video' ? 'webm' : 'jpg';
    let finalMime = mediaType === 'video' ? mediaBlob?.type || 'video/webm' : 'image/jpeg';

    if (mediaType === 'image') {
      try {
        finalBlob = await renderEditedImageBlob(
          mediaUrl,
          {
            filterCss,
            vignette: vignetteStrength,
            rotateDeg,
            flipX,
            aspect,
            textOverlay,
            textColor,
            textStyle,
            textPos,
            stickers,
          },
          'image/jpeg',
        );
        // Filter is already baked into the image pixels
        appliedFilterCss = undefined;
      } catch {
        // Fallback to raw image with CSS filter preserved
      }
    }

    if (!finalBlob) return null;
    const file = new File([finalBlob], `kiddsup_studio_${Date.now()}.${finalExt}`, { type: finalMime });
    const uploaded = await uploadUniversalFile(file, 'studio', uid);

    let songPayload: CameraPublishResult['song'];
    if (selectedSong) {
      let songUrl = selectedSong.songUrl;
      if (selectedSong.songFile) {
        const upSong = await uploadUniversalFile(selectedSong.songFile, 'audio', uid);
        songUrl = upSong.url;
      }
      songPayload = {
        songId: selectedSong.songId,
        songTitle: selectedSong.songTitle,
        songArtist: selectedSong.songArtist,
        songUrl,
        songStartSec: selectedSong.songStartSec,
        songDurationSec: selectedSong.songDurationSec,
      };
    }

    return {
      caption: caption.trim().slice(0, 1200) || textOverlay.trim().slice(0, 220),
      locationLabel: locationLabel.trim().slice(0, 80) || undefined,
      mediaUrl: uploaded.url,
      mediaType,
      filterCss: appliedFilterCss,
      filterName: activeFilter.id !== 'original' ? activeFilter.name : undefined,
      song: songPayload,
      stickers,
    };
  };

  const handlePublish = async (target: 'post' | 'story') => {
    setPublishing(target);
    try {
      const payload = await buildPublishPayload();
      if (!payload) return;
      if (target === 'post') {
        await onPublishPost(payload);
      } else {
        await onPublishStory(payload);
      }
      soundEngine.playStorySnap();
      songPlayer.stop();
      setStage('camera');
      resetEditor();
      onClose();
    } finally {
      setPublishing(null);
    }
  };

  const aspectClass =
    aspect === '1:1'
      ? 'aspect-square'
      : aspect === '4:5'
        ? 'aspect-[4/5]'
        : aspect === '9:16'
          ? 'aspect-[9/16]'
          : aspect === '16:9'
            ? 'aspect-video'
            : 'h-full w-full';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[65] bg-[#06030a] text-white flex flex-col overflow-hidden"
        >
          {/* Flash overlay pulse */}
          <AnimatePresence>
            {flashPulse && (
              <motion.div
                initial={{ opacity: 0.92 }}
                animate={{ opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-[90] bg-white pointer-events-none"
              />
            )}
          </AnimatePresence>

          {/* Top Bar */}
          <div className="shrink-0 h-14 px-4 flex items-center justify-between bg-gradient-to-b from-black/85 to-transparent z-20">
            <button
              type="button"
              onClick={() => {
                soundEngine.playModalClose();
                if (stage === 'edit') {
                  setStage('camera');
                  songPlayer.stop();
                } else {
                  stopCamera();
                  onClose();
                }
              }}
              aria-label={stage === 'edit' ? 'Back to camera' : 'Close camera'}
              className="w-10 h-10 rounded-full bg-white/12 hover:bg-white/22 backdrop-blur-md flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold tracking-tight">
                {stage === 'camera'
                  ? initialMode === 'story'
                    ? 'Story Camera'
                    : 'Kiddsup Camera'
                  : `Edit ${mediaType === 'video' ? 'Video' : 'Photo'}`}
              </span>
              {stage === 'camera' && recording && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-600 text-[11px] font-mono font-bold tabular-nums">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  00:{String(recordElapsed).padStart(2, '0')}
                </span>
              )}
            </div>

            {stage === 'camera' ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setFlashOn((v) => !v);
                  }}
                  aria-label="Toggle flash"
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                    flashOn ? 'bg-fuchsia-500 text-white' : 'bg-white/12 text-white/85'
                  }`}
                >
                  {flashOn ? <Zap className="w-4 h-4" /> : <ZapOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 10 : 0));
                  }}
                  aria-label="Cycle self timer"
                  className={`h-9 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                    timerSec > 0 ? 'bg-fuchsia-500 text-white' : 'bg-white/12 text-white/85'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" />
                  {timerSec > 0 ? `${timerSec}s` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    setGridOn((v) => !v);
                  }}
                  aria-label="Toggle grid"
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                    gridOn ? 'bg-fuchsia-500 text-white' : 'bg-white/12 text-white/85'
                  }`}
                >
                  <Grid3x3 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleDownloadEdited()}
                className="h-9 px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                {exporting ? (exportPct > 0 ? `${exportPct}%` : 'Saving...') : 'Download'}
              </button>
            )}
          </div>

          {/* Main Viewfinder / Editor Stage */}
          {stage === 'camera' ? (
            <div className="flex-1 flex flex-col relative overflow-hidden">
              <div className="flex-1 relative bg-black flex items-center justify-center overflow-hidden rounded-3xl mx-2 sm:mx-auto sm:max-w-lg sm:w-full border border-white/10">
                {cameraError ? (
                  <div className="p-6 text-center space-y-4 max-w-xs">
                    <div className="w-16 h-16 mx-auto rounded-3xl kidds-brand-gradient flex items-center justify-center shadow-xl shadow-fuchsia-500/30">
                      <Camera className="w-8 h-8" />
                    </div>
                    <p className="text-sm text-white/80 leading-relaxed">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => galleryRef.current?.click()}
                      className="px-5 py-2.5 rounded-2xl kidds-brand-gradient text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4" />
                      Import Photo / Video
                    </button>
                  </div>
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      style={{
                        filter: filterCss,
                        transform: `${facingMode === 'user' ? 'scaleX(-1) ' : ''}scale(${zoom})`,
                      }}
                      className="w-full h-full object-cover transition-[filter] duration-150"
                    />
                    {vignetteStrength > 2 && (
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background: `radial-gradient(circle, transparent 42%, rgba(6,2,14,${Math.min(0.82, vignetteStrength / 100)}) 100%)`,
                        }}
                      />
                    )}
                    {gridOn && (
                      <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
                        {Array.from({ length: 9 }).map((_, i) => (
                          <div key={i} className="border border-white/20" />
                        ))}
                      </div>
                    )}
                    {countdown !== null && (
                      <motion.div
                        key={countdown}
                        initial={{ scale: 1.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 flex items-center justify-center bg-black/35 pointer-events-none"
                      >
                        <span className="font-display text-8xl font-extrabold text-white drop-shadow-2xl">
                          {countdown}
                        </span>
                      </motion.div>
                    )}

                    {/* Zoom control */}
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-black/55 backdrop-blur-md rounded-full p-1 border border-white/15">
                      {[1, 1.5, 2, 3].map((z) => (
                        <button
                          key={z}
                          type="button"
                          onClick={() => {
                            soundEngine.playTap();
                            setZoom(z);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold cursor-pointer ${
                            zoom === z ? 'bg-fuchsia-500 text-white' : 'text-white/75'
                          }`}
                        >
                          {z}x
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Live Filter Strip on Camera */}
              <div className="shrink-0 px-3 pt-3 pb-2 flex items-center gap-2 overflow-x-auto no-scrollbar sm:justify-center">
                {allFilters.slice(0, 12).map((f) => {
                  const active = activeFilter.id === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playFilterSelect();
                        setActiveFilter(f);
                      }}
                      className={`shrink-0 flex flex-col items-center gap-1 cursor-pointer transition-transform ${
                        active ? 'scale-105' : 'opacity-75'
                      }`}
                    >
                      <span
                        className={`w-10 h-10 rounded-full border-2 ${
                          active ? 'border-fuchsia-400 shadow-lg shadow-fuchsia-500/40' : 'border-white/25'
                        }`}
                        style={{
                          background: `linear-gradient(135deg, #09060f 0%, ${f.accent} 65%, #f472b6 100%)`,
                          filter: buildFilterCss(f, DEFAULT_ADJUSTMENTS, 100),
                        }}
                      />
                      <span className="text-[10px] font-semibold truncate max-w-[54px]">{f.name}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playModalOpen();
                    setPackDrawerOpen(true);
                  }}
                  className="shrink-0 flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="w-10 h-10 rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 flex items-center justify-center">
                    <Download className="w-4 h-4 text-fuchsia-300" />
                  </span>
                  <span className="text-[10px] font-semibold text-fuchsia-200">Packs</span>
                </button>
              </div>

              {/* Camera Bottom Controls */}
              <div className="shrink-0 px-5 pt-2 pb-6 space-y-3 bg-gradient-to-t from-black via-black/90 to-transparent">
                <div className="flex items-center justify-center gap-5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      setCaptureMode('photo');
                    }}
                    className={`text-xs font-bold uppercase tracking-wider cursor-pointer ${
                      captureMode === 'photo' ? 'text-fuchsia-400' : 'text-white/55'
                    }`}
                  >
                    Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      setCaptureMode('video');
                    }}
                    className={`text-xs font-bold uppercase tracking-wider cursor-pointer ${
                      captureMode === 'video' ? 'text-fuchsia-400' : 'text-white/55'
                    }`}
                  >
                    Video
                  </button>
                </div>

                <div className="flex items-center justify-around max-w-sm mx-auto">
                  <button
                    type="button"
                    onClick={() => galleryRef.current?.click()}
                    aria-label="Open gallery"
                    className="w-12 h-12 rounded-2xl bg-white/12 hover:bg-white/22 flex items-center justify-center cursor-pointer"
                  >
                    <ImageIcon className="w-5 h-5" />
                  </button>

                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    type="button"
                    onClick={handleShutter}
                    aria-label={captureMode === 'video' ? (recording ? 'Stop recording' : 'Start recording') : 'Take photo'}
                    className="w-[74px] h-[74px] rounded-full p-1 border-4 border-white/90 shadow-xl shadow-fuchsia-500/35 flex items-center justify-center cursor-pointer"
                  >
                    {captureMode === 'video' ? (
                      recording ? (
                        <Square className="w-7 h-7 fill-rose-500 text-rose-500 rounded-sm" />
                      ) : (
                        <span className="w-full h-full rounded-full bg-gradient-to-br from-rose-500 via-fuchsia-500 to-purple-600" />
                      )
                    ) : (
                      <span className="w-full h-full rounded-full bg-gradient-to-br from-white via-fuchsia-100 to-pink-200" />
                    )}
                  </motion.button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      setFacingMode((m) => (m === 'user' ? 'environment' : 'user'));
                    }}
                    aria-label="Flip camera"
                    className="w-12 h-12 rounded-2xl bg-white/12 hover:bg-white/22 flex items-center justify-center cursor-pointer"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <input
                ref={galleryRef}
                type="file"
                accept="image/*,video/*"
                onChange={handlePickGallery}
                className="hidden"
              />
            </div>
          ) : (
            /* Editor Studio Mode (Image & Video) */
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Preview Canvas */}
              <div className="flex-1 min-h-0 p-3 flex items-center justify-center overflow-hidden bg-[#06030a]">
                <div
                  className={`relative max-h-full max-w-full overflow-hidden rounded-3xl border border-white/12 bg-black flex items-center justify-center ${aspectClass}`}
                >
                  {mediaUrl && mediaType === 'video' ? (
                    <video
                      src={mediaUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      style={{
                        filter: filterCss,
                        transform: `${flipX ? 'scaleX(-1) ' : ''}rotate(${rotateDeg}deg)`,
                      }}
                      className="max-h-full max-w-full object-cover"
                    />
                  ) : mediaUrl ? (
                    <img
                      src={mediaUrl}
                      alt="Edited preview"
                      style={{
                        filter: filterCss,
                        transform: `${flipX ? 'scaleX(-1) ' : ''}rotate(${rotateDeg}deg)`,
                      }}
                      className="max-h-full max-w-full object-cover"
                    />
                  ) : null}

                  {vignetteStrength > 2 && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background: `radial-gradient(circle, transparent 42%, rgba(6,2,14,${Math.min(0.84, vignetteStrength / 100)}) 100%)`,
                      }}
                    />
                  )}

                  {stickers.length > 0 && (
                    <div className="absolute top-3 right-3 text-3xl drop-shadow-lg pointer-events-none flex gap-1">
                      {stickers.map((s) => (
                        <span key={s}>{s}</span>
                      ))}
                    </div>
                  )}

                  {textOverlay.trim() && (
                    <div
                      className={`absolute inset-x-4 flex justify-center pointer-events-none ${
                        textPos === 'top'
                          ? 'top-5'
                          : textPos === 'center'
                            ? 'top-1/2 -translate-y-1/2'
                            : 'bottom-6'
                      }`}
                    >
                      <span
                        style={{
                          color: textColor,
                          textShadow:
                            textStyle === 'neon'
                              ? '0 0 18px #e879f9, 0 0 6px #ec4899'
                              : '0 2px 12px rgba(0,0,0,0.75)',
                        }}
                        className={`px-3 py-1 rounded-xl max-w-full text-center break-words ${
                          textStyle === 'classic'
                            ? 'bg-black/55 backdrop-blur-sm text-lg font-bold'
                            : textStyle === 'bold'
                              ? 'font-display text-2xl font-extrabold'
                              : textStyle === 'mono'
                                ? 'font-mono text-base font-semibold bg-black/45'
                                : 'text-xl font-extrabold'
                        }`}
                      >
                        {textOverlay}
                      </span>
                    </div>
                  )}

                  {selectedSong && (
                    <button
                      type="button"
                      onClick={() =>
                        songPlayer.toggle({
                          key: 'studio-song',
                          songId: selectedSong.songId,
                          songUrl: selectedSong.songUrl,
                          startSec: selectedSong.songStartSec,
                        })
                      }
                      className="absolute bottom-3 left-3 px-3 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-fuchsia-400/35 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {playingKey === 'studio-song' ? (
                        <Pause className="w-3.5 h-3.5 text-fuchsia-300 fill-fuchsia-300" />
                      ) : (
                        <Play className="w-3.5 h-3.5 text-fuchsia-300 fill-fuchsia-300" />
                      )}
                      <span className="max-w-[140px] truncate">{selectedSong.songTitle}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Transform quick strip */}
              <div className="shrink-0 px-4 py-2 flex items-center justify-between gap-2 border-t border-white/10 bg-[#0c0814]">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <Crop className="w-3.5 h-3.5 text-fuchsia-300 shrink-0 mr-1" />
                  {ASPECT_OPTIONS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => {
                        soundEngine.playTap();
                        setAspect(a);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize whitespace-nowrap cursor-pointer ${
                        aspect === a ? 'bg-fuchsia-500 text-white' : 'bg-white/8 text-white/70'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      setRotateDeg((r) => (r + 90) % 360);
                    }}
                    aria-label="Rotate 90 degrees"
                    className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      setFlipX((f) => !f);
                    }}
                    aria-label="Flip horizontal"
                    className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${
                      flipX ? 'bg-fuchsia-500 text-white' : 'bg-white/10'
                    }`}
                  >
                    <FlipHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Editor Tabs */}
              <div className="shrink-0 px-3 pt-2 bg-[#0c0814]">
                <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-white/6 max-w-xl mx-auto">
                  {(
                    [
                      { id: 'filters', label: 'Filters', icon: Sparkles },
                      { id: 'adjust', label: 'Adjust', icon: Sliders },
                      { id: 'text', label: 'Text', icon: Type },
                      { id: 'stickers', label: 'Stickers', icon: Smile },
                      { id: 'music', label: 'Music', icon: Music },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    const active = editorTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playTap();
                          setEditorTab(t.id);
                          if (t.id === 'music') setMusicOpen(true);
                        }}
                        className={`min-h-[38px] rounded-xl text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer transition-colors ${
                          active ? 'kidds-brand-gradient text-white shadow-sm' : 'text-white/70 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Tab Controls Panel */}
              <div className="shrink-0 px-4 py-3 bg-[#0c0814] max-h-[188px] overflow-y-auto">
                {editorTab === 'filters' && (
                  <div className="space-y-2.5 max-w-3xl mx-auto">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                        {FILTER_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              soundEngine.playTap();
                              setCategory(cat);
                            }}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                              category === cat
                                ? 'bg-white text-[#09060f]'
                                : 'bg-white/8 text-white/70 hover:bg-white/15'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playModalOpen();
                          setPackDrawerOpen(true);
                        }}
                        className="shrink-0 px-3 py-1.5 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Package className="w-3.5 h-3.5" />
                        Get Packs ({DOWNLOADABLE_FILTER_PACKS.length - downloadedPackIds.length})
                      </button>
                    </div>

                    <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                      {visibleFilters.map((preset) => {
                        const selected = activeFilter.id === preset.id;
                        const css = buildFilterCss(preset, DEFAULT_ADJUSTMENTS, 100);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playFilterSelect();
                              setActiveFilter(preset);
                            }}
                            className="shrink-0 flex flex-col items-center gap-1 w-[62px] cursor-pointer"
                          >
                            <div
                              className={`w-14 h-14 rounded-2xl overflow-hidden border-2 transition-transform ${
                                selected
                                  ? 'border-fuchsia-400 scale-105 shadow-lg shadow-fuchsia-500/30'
                                  : 'border-white/15'
                              }`}
                            >
                              {mediaUrl && mediaType === 'image' ? (
                                <img
                                  src={mediaUrl}
                                  alt={preset.name}
                                  style={{ filter: css }}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div
                                  style={{
                                    background: `linear-gradient(135deg, #09060f 0%, ${preset.accent} 60%, #f472b6 100%)`,
                                    filter: css,
                                  }}
                                  className="w-full h-full"
                                />
                              )}
                            </div>
                            <span
                              className={`text-[10px] font-semibold truncate w-full text-center ${
                                selected ? 'text-fuchsia-300' : 'text-white/75'
                              }`}
                            >
                              {preset.name}
                            </span>
                          </button>
                        );
                      })}
                      {visibleFilters.length === 0 && (
                        <button
                          type="button"
                          onClick={() => setPackDrawerOpen(true)}
                          className="text-xs text-fuchsia-200 underline py-4 px-2 cursor-pointer"
                        >
                          No downloaded filters yet — tap to download free filter packs.
                        </button>
                      )}
                    </div>

                    {activeFilter.id !== 'original' && (
                      <div className="flex items-center gap-3 pt-0.5">
                        <span className="text-[11px] text-white/70 w-16 shrink-0">Intensity</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={intensity}
                          onChange={(e) => setIntensity(Number(e.target.value))}
                          className="flex-1 accent-fuchsia-500"
                        />
                        <span className="text-[11px] font-mono tabular-nums w-9 text-right">{intensity}%</span>
                      </div>
                    )}
                  </div>
                )}

                {editorTab === 'adjust' && (
                  <div className="space-y-2.5 max-w-2xl mx-auto">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2.5">
                      {(
                        [
                          { key: 'brightness', label: 'Brightness', min: -50, max: 50 },
                          { key: 'contrast', label: 'Contrast', min: -50, max: 50 },
                          { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
                          { key: 'warmth', label: 'Warmth', min: 0, max: 100 },
                          { key: 'fade', label: 'Fade', min: 0, max: 60 },
                          { key: 'blur', label: 'Soft Glow', min: 0, max: 8 },
                          { key: 'hue', label: 'Hue', min: -180, max: 180 },
                          { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
                        ] as const
                      ).map((ctrl) => (
                        <label key={ctrl.key} className="block space-y-0.5">
                          <div className="flex items-center justify-between text-[11px] text-white/75">
                            <span>{ctrl.label}</span>
                            <span className="font-mono tabular-nums">{adjustments[ctrl.key]}</span>
                          </div>
                          <input
                            type="range"
                            min={ctrl.min}
                            max={ctrl.max}
                            value={adjustments[ctrl.key]}
                            onChange={(e) =>
                              setAdjustments((prev) => ({
                                ...prev,
                                [ctrl.key]: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-fuchsia-500"
                          />
                        </label>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playTap();
                        setAdjustments({ ...DEFAULT_ADJUSTMENTS });
                      }}
                      className="text-xs font-semibold text-fuchsia-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reset adjustments
                    </button>
                  </div>
                )}

                {editorTab === 'text' && (
                  <div className="space-y-2.5 max-w-xl mx-auto">
                    <input
                      type="text"
                      maxLength={80}
                      value={textOverlay}
                      onChange={(e) => setTextOverlay(e.target.value)}
                      placeholder="Add text onto your photo or video..."
                      className="w-full px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {(['classic', 'bold', 'neon', 'mono'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setTextStyle(st)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize cursor-pointer ${
                              textStyle === st ? 'bg-fuchsia-500 text-white' : 'bg-white/10 text-white/75'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        {(['top', 'center', 'bottom'] as const).map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() => setTextPos(pos)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize cursor-pointer ${
                              textPos === pos ? 'bg-white text-[#09060f]' : 'bg-white/10 text-white/75'
                            }`}
                          >
                            {pos}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {TEXT_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setTextColor(c)}
                            style={{ backgroundColor: c }}
                            aria-label={`Text color ${c}`}
                            className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                              textColor === c ? 'border-fuchsia-400 scale-110' : 'border-white/25'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {editorTab === 'stickers' && (
                  <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl mx-auto">
                    {STICKER_CHOICES.map((emoji) => {
                      const active = stickers.includes(emoji);
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            soundEngine.playTap();
                            setStickers((prev) =>
                              prev.includes(emoji)
                                ? prev.filter((x) => x !== emoji)
                                : prev.length < 5
                                  ? [...prev, emoji]
                                  : prev,
                            );
                          }}
                          className={`w-11 h-11 rounded-2xl text-2xl flex items-center justify-center transition-all cursor-pointer ${
                            active
                              ? 'bg-fuchsia-500/30 ring-2 ring-fuchsia-400 scale-105'
                              : 'bg-white/8 hover:bg-white/16'
                          }`}
                        >
                          {emoji}
                        </button>
                      );
                    })}
                  </div>
                )}

                {editorTab === 'music' && (
                  <div className="flex items-center justify-between gap-3 max-w-xl mx-auto py-1">
                    {selectedSong ? (
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl kidds-brand-gradient flex items-center justify-center shrink-0">
                          <Music className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{selectedSong.songTitle}</div>
                          <div className="text-xs text-white/60 truncate">{selectedSong.songArtist}</div>
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-white/65">No song attached yet.</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setMusicOpen(true)}
                      className="px-4 py-2 rounded-xl kidds-brand-gradient text-xs font-semibold cursor-pointer"
                    >
                      {selectedSong ? 'Change Song' : 'Pick a Song'}
                    </button>
                  </div>
                )}
              </div>

              {/* Caption + Publish Bar */}
              <div className="shrink-0 px-4 py-3 border-t border-white/10 bg-black space-y-2.5">
                <div className="flex items-center gap-2 max-w-3xl mx-auto">
                  <input
                    type="text"
                    maxLength={1200}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Write a caption..."
                    className="flex-1 px-3.5 py-2.5 rounded-2xl bg-white/10 border border-white/12 text-xs text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                  />
                  <div className="relative w-32 hidden sm:block">
                    <MapPin className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      maxLength={80}
                      value={locationLabel}
                      onChange={(e) => setLocationLabel(e.target.value)}
                      placeholder="Location"
                      className="w-full pl-8 pr-2.5 py-2.5 rounded-2xl bg-white/10 border border-white/12 text-xs text-white placeholder:text-white/45 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 max-w-3xl mx-auto">
                  <button
                    type="button"
                    disabled={publishing !== null}
                    onClick={() => void handlePublish('story')}
                    className="flex-1 min-h-[44px] rounded-2xl bg-white/12 hover:bg-white/20 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Video className="w-4 h-4 text-fuchsia-300" />
                    {publishing === 'story' ? 'Sharing...' : 'Add to Story'}
                  </button>
                  <button
                    type="button"
                    disabled={publishing !== null}
                    onClick={() => void handlePublish('post')}
                    className="flex-1 min-h-[44px] rounded-2xl kidds-brand-gradient text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-lg shadow-fuchsia-500/30 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    {publishing === 'post' ? 'Publishing...' : 'Post to Feed'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Downloadable Filter Packs Drawer */}
          <AnimatePresence>
            {packDrawerOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setPackDrawerOpen(false)}
                className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
              >
                <motion.div
                  onClick={(e) => e.stopPropagation()}
                  initial={{ y: 70, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 60, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                  className="w-full max-w-md max-h-[82vh] rounded-t-[32px] sm:rounded-[32px] bg-[#0e0918] border border-fuchsia-500/25 shadow-2xl flex flex-col overflow-hidden"
                >
                  <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
                    <div>
                      <h3 className="font-display text-base font-bold">Download Filter Packs</h3>
                      <p className="text-[11px] text-white/60">
                        {downloadedPackIds.length} of {DOWNLOADABLE_FILTER_PACKS.length} packs installed · 42 total filters
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPackDrawerOpen(false)}
                      className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {DOWNLOADABLE_FILTER_PACKS.map((pack) => {
                      const installed = downloadedPackIds.includes(pack.id);
                      const isBusy = downloadingPackId === pack.id;
                      return (
                        <div
                          key={pack.id}
                          className="rounded-2xl p-3.5 bg-white/6 border border-white/10 space-y-3"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              style={{ background: pack.previewGradient }}
                              className="w-12 h-12 rounded-2xl shrink-0 shadow-md"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-bold text-white truncate">{pack.name}</div>
                              <div className="text-[11px] text-white/60 leading-snug">{pack.tagline}</div>
                              <div className="text-[10px] text-fuchsia-300 mt-0.5 font-medium">
                                {pack.badge} · {pack.sizeLabel} · Free
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            {pack.filters.map((f) => (
                              <span
                                key={f.id}
                                className="px-2 py-0.5 rounded-md bg-white/8 text-[10px] text-white/80"
                              >
                                {f.name}
                              </span>
                            ))}
                          </div>

                          <div className="flex items-center gap-2">
                            {installed ? (
                              <div className="flex-1 min-h-[36px] rounded-xl bg-emerald-500/18 text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5">
                                <Check className="w-3.5 h-3.5" /> Downloaded
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDownloadPack(pack.id)}
                                className="flex-1 min-h-[36px] rounded-xl kidds-brand-gradient text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-75"
                              >
                                <Download className="w-3.5 h-3.5" />
                                {isBusy ? `Downloading ${downloadProgress}%` : 'Download Pack'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                downloadFilterPackPresetFile(pack);
                                soundEngine.playDownloadDone();
                                onToast(`Saved ${pack.name} preset file`);
                              }}
                              title="Save preset JSON file"
                              className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                            >
                              Export
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Song Picker */}
          <MusicPickerModal
            open={musicOpen}
            selectedSong={selectedSong}
            onClose={() => setMusicOpen(false)}
            onSelectSong={setSelectedSong}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
