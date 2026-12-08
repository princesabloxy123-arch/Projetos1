import type { CinemaScoreMood } from '../data/projectBookData';

interface ScoreDefinition {
  rootFreq: number;
  chordIntervals: number[]; // semitones above root
  arpeggioIntervals: number[];
  pulseIntervalMs: number;
  filterBaseHz: number;
  filterPeakHz: number;
}

const SCORE_PROFILES: Record<CinemaScoreMood, ScoreDefinition> = {
  'sci-fi-suspense': {
    rootFreq: 73.42, // D2
    chordIntervals: [0, 7, 15, 22, 26], // Dm9 mysterious open voicing
    arpeggioIntervals: [12, 19, 24, 27, 26, 19],
    pulseIntervalMs: 750,
    filterBaseHz: 260,
    filterPeakHz: 980,
  },
  'cyber-thriller': {
    rootFreq: 92.5, // F#2
    chordIntervals: [0, 7, 12, 15, 22],
    arpeggioIntervals: [12, 15, 19, 24, 22, 15],
    pulseIntervalMs: 560,
    filterBaseHz: 300,
    filterPeakHz: 1350,
  },
  'epic-prestige': {
    rootFreq: 65.41, // C2
    chordIntervals: [0, 7, 12, 16, 19, 24],
    arpeggioIntervals: [12, 19, 24, 28, 31, 24],
    pulseIntervalMs: 880,
    filterBaseHz: 320,
    filterPeakHz: 1180,
  },
  'high-stakes': {
    rootFreq: 110.0, // A2
    chordIntervals: [0, 7, 12, 15, 19],
    arpeggioIntervals: [12, 15, 19, 22, 24, 19],
    pulseIntervalMs: 520,
    filterBaseHz: 280,
    filterPeakHz: 1220,
  },
  'tactical-action': {
    rootFreq: 82.41, // E2
    chordIntervals: [0, 7, 12, 15, 23],
    arpeggioIntervals: [12, 19, 24, 26, 24, 19],
    pulseIntervalMs: 600,
    filterBaseHz: 250,
    filterPeakHz: 1100,
  },
};

function semitonesToHz(baseHz: number, semitones: number): number {
  return baseHz * Math.pow(2, semitones / 12);
}

export class CinemaSoundtrackEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private droneOscillators: OscillatorNode[] = [];
  private pulseTimer: number | null = null;
  private swellTimer: number | null = null;
  private playing = false;
  private muted = false;
  private volume = 0.52;
  private stepIdx = 0;

  public start(mood: CinemaScoreMood): void {
    this.stop();

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(
      this.muted ? 0.0001 : Math.max(0.05, this.volume * 0.45),
      ctx.currentTime + 1.1
    );

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    const profile = SCORE_PROFILES[mood];
    lowpass.frequency.setValueAtTime(profile.filterBaseHz, ctx.currentTime);
    lowpass.Q.setValueAtTime(2.4, ctx.currentTime);

    // Subtle cinema hall stereo echo
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.34;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.36;
    const delayMix = ctx.createGain();
    delayMix.gain.value = 0.3;

    lowpass.connect(master);
    lowpass.connect(delay);
    delay.connect(delayFeedback);
    delayFeedback.connect(delay);
    delay.connect(delayMix);
    delayMix.connect(master);
    master.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = master;
    this.filterNode = lowpass;
    this.playing = true;
    this.stepIdx = 0;

    // 1. Deep cinematic drone + lush detuned strings pad
    profile.chordIntervals.forEach((semi, idx) => {
      const osc = ctx.createOscillator();
      const voiceGain = ctx.createGain();

      osc.type = idx === 0 ? 'sawtooth' : idx % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(semitonesToHz(profile.rootFreq, semi), ctx.currentTime);
      osc.detune.setValueAtTime((idx - 2) * 6.5, ctx.currentTime);

      voiceGain.gain.setValueAtTime(idx === 0 ? 0.28 : 0.11, ctx.currentTime);
      osc.connect(voiceGain);
      voiceGain.connect(lowpass);
      osc.start();
      this.droneOscillators.push(osc);
    });

    // 2. Slow cinematic filter swell (builds suspense tension and releases)
    const runSwell = () => {
      if (!this.ctx || !this.filterNode || !this.playing) return;
      const now = this.ctx.currentTime;
      this.filterNode.frequency.cancelScheduledValues(now);
      this.filterNode.frequency.setValueAtTime(profile.filterBaseHz, now);
      this.filterNode.frequency.exponentialRampToValueAtTime(profile.filterPeakHz, now + 3.2);
      this.filterNode.frequency.exponentialRampToValueAtTime(profile.filterBaseHz, now + 6.4);
    };
    runSwell();
    this.swellTimer = window.setInterval(runSwell, 6500);

    // 3. Rhythmic suspense heartbeat bass + cinema chime/piano motif
    const triggerBeat = () => {
      if (!this.ctx || !this.filterNode || !this.playing) return;
      const now = this.ctx.currentTime;
      const beat = this.stepIdx;
      this.stepIdx += 1;

      // Deep cinematic timpani / sub impact on every 4th step
      if (beat % 4 === 0) {
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(profile.rootFreq * 1.4, now);
        sub.frequency.exponentialRampToValueAtTime(profile.rootFreq * 0.55, now + 0.45);
        subGain.gain.setValueAtTime(0.45, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        sub.connect(subGain);
        subGain.connect(this.masterGain!);
        sub.start(now);
        sub.stop(now + 0.58);
      }

      // Suspenseful high piano / bell pulse note
      const noteSemi =
        profile.arpeggioIntervals[beat % profile.arpeggioIntervals.length];
      const chime = this.ctx.createOscillator();
      const chimeGain = this.ctx.createGain();
      chime.type = beat % 2 === 0 ? 'triangle' : 'sine';
      chime.frequency.setValueAtTime(
        semitonesToHz(profile.rootFreq * 2, noteSemi),
        now
      );

      chimeGain.gain.setValueAtTime(0.001, now);
      chimeGain.gain.linearRampToValueAtTime(0.14, now + 0.03);
      chimeGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);

      chime.connect(chimeGain);
      chimeGain.connect(this.filterNode);
      chime.start(now);
      chime.stop(now + 1.0);
    };

    triggerBeat();
    this.pulseTimer = window.setInterval(triggerBeat, profile.pulseIntervalMs);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(
        muted ? 0.0001 : Math.max(0.05, this.volume * 0.45),
        now,
        0.08
      );
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (!this.muted && this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(
        Math.max(0.0001, this.volume * 0.45),
        now,
        0.08
      );
    }
  }

  public stop(): void {
    this.playing = false;
    if (this.pulseTimer !== null) {
      window.clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
    if (this.swellTimer !== null) {
      window.clearInterval(this.swellTimer);
      this.swellTimer = null;
    }
    for (const osc of this.droneOscillators) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore already stopped
      }
    }
    this.droneOscillators = [];
    if (this.ctx) {
      const oldCtx = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      this.filterNode = null;
      void oldCtx.close().catch(() => {});
    }
  }
}
