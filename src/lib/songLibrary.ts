// Built-in musical soundtrack library + single active audio playback controller.
// Plays original Web Audio synth loops (chords + bass + soft percussion) for built-in tracks,
// and HTMLAudioElement for user-uploaded MP3 / WAV / M4A / OGG files.

export interface BuiltInTrack {
  id: string;
  title: string;
  artist: string;
  genre: 'Chill' | 'Pop' | 'Lo-Fi' | 'R&B' | 'Electronic' | 'Mood';
  bpm: number;
  durationSec: number;
  gradient: string;
  chords: number[][]; // 4-bar chord frequencies in Hz
  bass: number[]; // 4-bar root bass frequencies in Hz
  wave: OscillatorType;
  percussion: boolean;
}

export const BUILT_IN_TRACKS: BuiltInTrack[] = [
  {
    id: 'midnight_velvet',
    title: 'Midnight Velvet',
    artist: 'Kiddsup Sounds',
    genre: 'Mood',
    bpm: 92,
    durationSec: 28,
    gradient: 'linear-gradient(135deg, #09060f 0%, #6b21a8 52%, #ec4899 100%)',
    chords: [
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
      [164.81, 196.0, 246.94, 329.63],
    ],
    bass: [110.0, 87.31, 98.0, 82.41],
    wave: 'sine',
    percussion: true,
  },
  {
    id: 'pink_skyline',
    title: 'Pink Skyline',
    artist: 'Velour Club',
    genre: 'Pop',
    bpm: 112,
    durationSec: 24,
    gradient: 'linear-gradient(135deg, #be185d 0%, #d946ef 55%, #f9a8d4 100%)',
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0],
    ],
    bass: [130.81, 110.0, 87.31, 98.0],
    wave: 'triangle',
    percussion: true,
  },
  {
    id: 'afterhours',
    title: 'Afterhours',
    artist: 'Noir Studio',
    genre: 'R&B',
    bpm: 84,
    durationSec: 30,
    gradient: 'linear-gradient(135deg, #18181b 0%, #4c1d95 60%, #9d174d 100%)',
    chords: [
      [196.0, 233.08, 293.66, 349.23],
      [155.56, 196.0, 233.08, 293.66],
      [174.61, 207.65, 261.63, 311.13],
      [146.83, 174.61, 220.0, 261.63],
    ],
    bass: [98.0, 77.78, 87.31, 73.42],
    wave: 'sine',
    percussion: true,
  },
  {
    id: 'neon_pulse',
    title: 'Neon Pulse',
    artist: 'Synth Echo',
    genre: 'Electronic',
    bpm: 122,
    durationSec: 22,
    gradient: 'linear-gradient(135deg, #581c87 0%, #ec4899 50%, #f43f5e 100%)',
    chords: [
      [293.66, 349.23, 440.0, 523.25],
      [233.08, 293.66, 349.23, 440.0],
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
    ],
    bass: [146.83, 116.54, 130.81, 110.0],
    wave: 'sawtooth',
    percussion: true,
  },
  {
    id: 'lofi_rain',
    title: 'Lo-Fi Rain',
    artist: 'Cloud Tape',
    genre: 'Lo-Fi',
    bpm: 76,
    durationSec: 32,
    gradient: 'linear-gradient(135deg, #312e81 0%, #7e22ce 55%, #c4b5fd 100%)',
    chords: [
      [246.94, 293.66, 369.99, 440.0],
      [220.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 369.99],
      [185.0, 220.0, 277.18, 329.63],
    ],
    bass: [123.47, 110.0, 98.0, 92.5],
    wave: 'triangle',
    percussion: false,
  },
  {
    id: 'golden_drift',
    title: 'Golden Drift',
    artist: 'Solstice FM',
    genre: 'Chill',
    bpm: 96,
    durationSec: 26,
    gradient: 'linear-gradient(135deg, #9d174d 0%, #f59e0b 55%, #fde68a 100%)',
    chords: [
      [220.0, 277.18, 329.63, 415.3],
      [185.0, 220.0, 277.18, 329.63],
      [146.83, 185.0, 220.0, 277.18],
      [164.81, 207.65, 246.94, 329.63],
    ],
    bass: [110.0, 92.5, 73.42, 82.41],
    wave: 'sine',
    percussion: true,
  },
  {
    id: 'cloudwalk',
    title: 'Cloudwalk',
    artist: 'Maya Lane',
    genre: 'Chill',
    bpm: 88,
    durationSec: 28,
    gradient: 'linear-gradient(135deg, #4f46e5 0%, #a855f7 55%, #f472b6 100%)',
    chords: [
      [261.63, 311.13, 392.0, 466.16],
      [207.65, 261.63, 311.13, 392.0],
      [233.08, 293.66, 349.23, 466.16],
      [196.0, 233.08, 293.66, 392.0],
    ],
    bass: [130.81, 103.83, 116.54, 98.0],
    wave: 'sine',
    percussion: false,
  },
  {
    id: 'electric_bloom',
    title: 'Electric Bloom',
    artist: 'Pulse Collective',
    genre: 'Electronic',
    bpm: 118,
    durationSec: 22,
    gradient: 'linear-gradient(135deg, #09060f 0%, #db2777 50%, #7c3aed 100%)',
    chords: [
      [329.63, 392.0, 493.88, 587.33],
      [261.63, 329.63, 392.0, 493.88],
      [293.66, 369.99, 440.0, 523.25],
      [246.94, 293.66, 369.99, 493.88],
    ],
    bass: [164.81, 130.81, 146.83, 123.47],
    wave: 'triangle',
    percussion: true,
  },
  {
    id: 'velour_nights',
    title: 'Velour Nights',
    artist: 'Kiddsup Sounds',
    genre: 'R&B',
    bpm: 82,
    durationSec: 30,
    gradient: 'linear-gradient(135deg, #3b0764 0%, #86198f 55%, #ec4899 100%)',
    chords: [
      [174.61, 207.65, 261.63, 329.63],
      [196.0, 233.08, 293.66, 349.23],
      [155.56, 196.0, 233.08, 293.66],
      [146.83, 174.61, 220.0, 261.63],
    ],
    bass: [87.31, 98.0, 77.78, 73.42],
    wave: 'sine',
    percussion: true,
  },
  {
    id: 'starlight_keys',
    title: 'Starlight Keys',
    artist: 'Dream Unit',
    genre: 'Lo-Fi',
    bpm: 80,
    durationSec: 30,
    gradient: 'linear-gradient(135deg, #0f172a 0%, #6d28d9 52%, #f472b6 100%)',
    chords: [
      [293.66, 369.99, 440.0, 554.37],
      [246.94, 293.66, 369.99, 440.0],
      [220.0, 277.18, 329.63, 415.3],
      [196.0, 246.94, 293.66, 369.99],
    ],
    bass: [146.83, 123.47, 110.0, 98.0],
    wave: 'sine',
    percussion: false,
  },
  {
    id: 'silk_waves',
    title: 'Silk Waves',
    artist: 'Astra Studio',
    genre: 'Mood',
    bpm: 94,
    durationSec: 26,
    gradient: 'linear-gradient(135deg, #111827 0%, #9333ea 52%, #fb7185 100%)',
    chords: [
      [220.0, 261.63, 329.63, 415.3],
      [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [164.81, 207.65, 246.94, 329.63],
    ],
    bass: [110.0, 98.0, 87.31, 82.41],
    wave: 'triangle',
    percussion: true,
  },
  {
    id: 'city_glow',
    title: 'City Glow',
    artist: 'Sunset Radio',
    genre: 'Pop',
    bpm: 108,
    durationSec: 24,
    gradient: 'linear-gradient(135deg, #701a75 0%, #ec4899 55%, #fb923c 100%)',
    chords: [
      [261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66],
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 261.63],
    ],
    bass: [130.81, 98.0, 110.0, 87.31],
    wave: 'triangle',
    percussion: true,
  },
];

export function findBuiltInTrack(id?: string): BuiltInTrack | undefined {
  if (!id) return undefined;
  return BUILT_IN_TRACKS.find((t) => t.id === id);
}

type Listener = (activeKey: string | null) => void;

class KiddsupSongPlayer {
  private ctx: AudioContext | null = null;
  private loopTimer: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private activeKey: string | null = null;
  private barIndex = 0;
  private listeners = new Set<Listener>();

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  public getActiveKey(): string | null {
    return this.activeKey;
  }

  private emit() {
    this.listeners.forEach((fn) => fn(this.activeKey));
  }

  private getCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public stop(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
    if (this.activeKey !== null) {
      this.activeKey = null;
      this.emit();
    }
  }

  public toggle(options: { key: string; songId?: string; songUrl?: string; startSec?: number }): void {
    if (this.activeKey === options.key) {
      this.stop();
      return;
    }
    this.play(options);
  }

  public play(options: { key: string; songId?: string; songUrl?: string; startSec?: number }): void {
    this.stop();
    this.activeKey = options.key;
    this.emit();

    if (options.songUrl) {
      const el = new Audio(options.songUrl);
      el.loop = true;
      el.volume = 0.78;
      if (options.startSec && options.startSec > 0) {
        el.currentTime = options.startSec;
      }
      el.onended = () => this.stop();
      el.onerror = () => this.stop();
      this.audioEl = el;
      void el.play().catch(() => {
        this.stop();
      });
      return;
    }

    const track = findBuiltInTrack(options.songId) || BUILT_IN_TRACKS[0];
    this.barIndex = 0;
    const barDurationMs = Math.round((60 / track.bpm) * 1000 * 2);

    const scheduleBar = () => {
      const ctx = this.getCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const durSec = barDurationMs / 1000;
      const chord = track.chords[this.barIndex % track.chords.length];
      const bassFreq = track.bass[this.barIndex % track.bass.length];
      this.barIndex += 1;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(track.wave === 'sawtooth' ? 920 : 1450, now);
      filter.connect(ctx.destination);

      // Soft warm chord pad
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = track.wave;
        osc.frequency.setValueAtTime(freq, now + idx * 0.015);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(track.wave === 'sawtooth' ? 0.014 : 0.024, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec * 0.96);
        osc.connect(gain);
        gain.connect(filter);
        osc.start(now + idx * 0.015);
        osc.stop(now + durSec + 0.05);
      });

      // Sub bass pulse
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(bassFreq, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.exponentialRampToValueAtTime(0.075, now + 0.04);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + durSec * 0.85);
      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);
      bassOsc.start(now);
      bassOsc.stop(now + durSec + 0.02);

      // Gentle rhythmic kick & hi-hat tick
      if (track.percussion) {
        [0, durSec * 0.5].forEach((offset) => {
          const kOsc = ctx.createOscillator();
          const kGain = ctx.createGain();
          kOsc.type = 'sine';
          kOsc.frequency.setValueAtTime(118, now + offset);
          kOsc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.14);
          kGain.gain.setValueAtTime(0.08, now + offset);
          kGain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.16);
          kOsc.connect(kGain);
          kGain.connect(ctx.destination);
          kOsc.start(now + offset);
          kOsc.stop(now + offset + 0.18);
        });
      }
    };

    scheduleBar();
    this.loopTimer = window.setInterval(scheduleBar, barDurationMs);
  }
}

export const songPlayer = new KiddsupSongPlayer();
