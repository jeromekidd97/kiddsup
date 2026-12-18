// Synthesized tactile UI sound engine using the Web Audio API.
// Single gentle glassy startup note + distinct subtle sounds across every interaction.

class KiddsupSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private ringtoneTimer: number | null = null;
  private startupPlayed = false;

  constructor() {
    try {
      const saved = localStorage.getItem('kiddsup-sound');
      if (saved === 'off') this.enabled = false;
    } catch {
      // ignore storage restrictions
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    try {
      localStorage.setItem('kiddsup-sound', next ? 'on' : 'off');
    } catch {
      // ignore storage restrictions
    }
    if (!next) this.stopRingtone();
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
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

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
    delay = 0,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.02, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  /**
   * Minimal single soft glassy startup tone — plays at most once per page load.
   */
  public playStartupChime(): void {
    if (this.startupPlayed) return;
    this.startupPlayed = true;
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.56);
  }

  public playTap(): void {
    this.tone(620, 420, 0.042, 0.028, 'sine');
  }

  public playNavSwitch(): void {
    this.tone(460, 560, 0.055, 0.032, 'triangle');
  }

  public playToggle(on: boolean): void {
    if (on) {
      this.tone(420, 680, 0.08, 0.04, 'sine');
    } else {
      this.tone(560, 340, 0.08, 0.036, 'sine');
    }
  }

  public playModalOpen(): void {
    this.tone(360, 600, 0.11, 0.032, 'sine');
  }

  public playModalClose(): void {
    this.tone(520, 310, 0.09, 0.026, 'sine');
  }

  public playMessageSend(): void {
    this.tone(340, 740, 0.12, 0.07, 'sine');
  }

  public playMessageReceive(): void {
    this.tone(587.33, 587.33, 0.16, 0.055, 'sine', 0);
    this.tone(880, 880, 0.2, 0.05, 'sine', 0.07);
  }

  public playFileAttach(): void {
    this.tone(760, 980, 0.08, 0.04, 'triangle');
  }

  public playVoiceStart(): void {
    this.tone(520, 780, 0.1, 0.05, 'sine');
  }

  public playVoiceStop(): void {
    this.tone(640, 420, 0.08, 0.04, 'sine', 0);
    this.tone(420, 300, 0.1, 0.036, 'sine', 0.07);
  }

  public playLocationPin(): void {
    this.tone(820, 820, 0.12, 0.042, 'sine', 0);
    this.tone(1046.5, 1046.5, 0.18, 0.032, 'sine', 0.09);
  }

  public playStorySnap(): void {
    this.tone(980, 220, 0.07, 0.075, 'triangle');
  }

  public playLikePop(): void {
    this.tone(430, 960, 0.13, 0.07, 'sine');
  }

  public playUnlike(): void {
    this.tone(540, 320, 0.09, 0.04, 'sine');
  }

  public playShareChime(): void {
    this.tone(659.25, 659.25, 0.1, 0.038, 'sine', 0);
    this.tone(987.77, 1174.66, 0.16, 0.038, 'sine', 0.06);
  }

  public playFriendAdded(): void {
    this.tone(523.25, 523.25, 0.12, 0.045, 'sine', 0);
    this.tone(659.25, 659.25, 0.12, 0.045, 'sine', 0.06);
    this.tone(783.99, 783.99, 0.22, 0.05, 'sine', 0.12);
  }

  public playSuccess(): void {
    this.tone(523.25, 659.25, 0.12, 0.045, 'sine', 0);
    this.tone(783.99, 783.99, 0.2, 0.045, 'sine', 0.08);
  }

  public playDeleteTick(): void {
    this.tone(240, 120, 0.11, 0.05, 'triangle');
  }

  public playErrorThud(): void {
    this.tone(210, 170, 0.09, 0.048, 'triangle', 0);
    this.tone(180, 140, 0.11, 0.042, 'triangle', 0.09);
  }

  public playShutter(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.065);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.2);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1100, ctx.currentTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.065);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
    this.tone(1400, 320, 0.045, 0.055, 'triangle', 0);
  }

  public playCountdownBeep(finalBeep = false): void {
    this.tone(finalBeep ? 987.77 : 659.25, finalBeep ? 1174.66 : 659.25, finalBeep ? 0.16 : 0.08, 0.045, 'sine');
  }

  public playFilterSelect(): void {
    this.tone(720, 880, 0.045, 0.025, 'sine');
  }

  public playRecordStart(): void {
    this.tone(440, 660, 0.09, 0.05, 'sine', 0);
    this.tone(880, 880, 0.12, 0.04, 'sine', 0.07);
  }

  public playRecordStop(): void {
    this.tone(660, 440, 0.09, 0.045, 'sine', 0);
    this.tone(330, 260, 0.14, 0.04, 'triangle', 0.07);
  }

  public playDownloadDone(): void {
    this.tone(587.33, 587.33, 0.1, 0.045, 'sine', 0);
    this.tone(783.99, 783.99, 0.12, 0.045, 'sine', 0.07);
    this.tone(1174.66, 1174.66, 0.22, 0.05, 'sine', 0.14);
  }

  public playRefreshWhoosh(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(1500, ctx.currentTime + 0.2);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  public playCallConnect(): void {
    this.tone(440, 440, 0.18, 0.05, 'sine', 0);
    this.tone(554.37, 554.37, 0.18, 0.05, 'sine', 0.06);
    this.tone(659.25, 659.25, 0.26, 0.05, 'sine', 0.12);
  }

  public playCallEnd(): void {
    this.tone(523.25, 523.25, 0.18, 0.05, 'triangle', 0);
    this.tone(349.23, 349.23, 0.22, 0.05, 'triangle', 0.09);
  }

  public startRingtone(): void {
    this.stopRingtone();
    const chime = () => {
      this.tone(659.25, 659.25, 0.2, 0.055, 'sine', 0);
      this.tone(783.99, 783.99, 0.2, 0.055, 'sine', 0.14);
      this.tone(987.77, 987.77, 0.2, 0.055, 'sine', 0.28);
      this.tone(783.99, 783.99, 0.22, 0.045, 'sine', 0.42);
    };
    chime();
    this.ringtoneTimer = window.setInterval(chime, 2100);
  }

  public stopRingtone(): void {
    if (this.ringtoneTimer !== null) {
      window.clearInterval(this.ringtoneTimer);
      this.ringtoneTimer = null;
    }
  }
}

export const soundEngine = new KiddsupSoundEngine();
