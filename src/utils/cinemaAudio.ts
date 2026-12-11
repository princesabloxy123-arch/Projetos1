import type { CinemaScoreMood } from '../data/projectBookData';

interface ScoreDefinition {
  rootFreq: number;
  chordIntervals: number[];
  arpeggioIntervals: number[];
  progressionOffsets: number[];
  pulseIntervalMs: number;
  filterBaseHz: number;
  filterPeakHz: number;
}

const SCORE_PROFILES: Record<CinemaScoreMood, ScoreDefinition> = {
  'sci-fi-suspense': {
    rootFreq: 73.42, // D2
    chordIntervals: [0, 7, 15, 22, 26],
    arpeggioIntervals: [12, 19, 24, 27, 26, 19, 15, 24],
    progressionOffsets: [0, 5, 3, 7],
    pulseIntervalMs: 520,
    filterBaseHz: 320,
    filterPeakHz: 1250,
  },
  'cyber-thriller': {
    rootFreq: 92.5, // F#2
    chordIntervals: [0, 7, 12, 15, 22],
    arpeggioIntervals: [12, 15, 19, 24, 22, 19, 15, 27],
    progressionOffsets: [0, 3, 7, 5],
    pulseIntervalMs: 460,
    filterBaseHz: 340,
    filterPeakHz: 1450,
  },
  'epic-prestige': {
    rootFreq: 65.41, // C2
    chordIntervals: [0, 7, 12, 16, 19, 24],
    arpeggioIntervals: [12, 19, 24, 28, 31, 24, 19, 28],
    progressionOffsets: [0, 5, 7, 4],
    pulseIntervalMs: 540,
    filterBaseHz: 360,
    filterPeakHz: 1380,
  },
  'high-stakes': {
    rootFreq: 110.0, // A2
    chordIntervals: [0, 7, 12, 15, 19],
    arpeggioIntervals: [12, 15, 19, 22, 24, 19, 15, 22],
    progressionOffsets: [0, 5, 3, 7],
    pulseIntervalMs: 450,
    filterBaseHz: 310,
    filterPeakHz: 1320,
  },
  'tactical-action': {
    rootFreq: 82.41, // E2
    chordIntervals: [0, 7, 12, 15, 23],
    arpeggioIntervals: [12, 19, 24, 26, 24, 19, 14, 24],
    progressionOffsets: [0, 3, 5, 7],
    pulseIntervalMs: 480,
    filterBaseHz: 300,
    filterPeakHz: 1280,
  },
};

function semitonesToHz(baseHz: number, semitones: number): number {
  return baseHz * Math.pow(2, semitones / 12);
}

export class CinemaSoundtrackEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private droneOscillators: Array<{ osc: OscillatorNode; interval: number; isBase: boolean }> = [];
  private noiseBuffer: AudioBuffer | null = null;
  private pulseTimer: number | null = null;
  private swellTimer: number | null = null;
  private playing = false;
  private muted = false;
  private volume = 0.55;
  private stepIdx = 0;
  private currentMood: CinemaScoreMood = 'epic-prestige';
  private activeTranspose = 0;

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private schedulePulseLoop(): void {
    if (this.pulseTimer !== null) {
      window.clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }

    const triggerBeat = () => {
      if (!this.ctx || !this.filterNode || !this.masterGain || !this.playing) return;
      const profile = SCORE_PROFILES[this.currentMood];
      const now = this.ctx.currentTime;
      const beat = this.stepIdx;
      this.stepIdx += 1;

      const barOffset =
        profile.progressionOffsets[
          Math.floor(beat / 8) % profile.progressionOffsets.length
        ] ?? 0;
      const transpose = (barOffset + this.activeTranspose) % 12;

      // Retune drone gently at bar boundaries for real harmonic progression
      if (beat % 8 === 0) {
        this.retuneDrones(profile, transpose);
      }

      // Warm kick / low pulse on beat 0 & 4
      if (beat % 4 === 0) {
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        const kickRoot = semitonesToHz(profile.rootFreq, transpose);
        sub.frequency.setValueAtTime(kickRoot * 1.55, now);
        sub.frequency.exponentialRampToValueAtTime(Math.max(38, kickRoot * 0.62), now + 0.34);
        subGain.gain.setValueAtTime(0.38, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        sub.connect(subGain);
        subGain.connect(this.masterGain);
        sub.start(now);
        sub.stop(now + 0.45);
      }

      // Crisp soft hi-hat / shaker pulse on off-beats for upbeat movement
      if (beat % 2 === 1) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.ensureNoiseBuffer(this.ctx);
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(6200, now);
        const hatGain = this.ctx.createGain();
        hatGain.gain.setValueAtTime(0.0001, now);
        hatGain.gain.linearRampToValueAtTime(0.035, now + 0.008);
        hatGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
        noise.connect(hp);
        hp.connect(hatGain);
        hatGain.connect(this.masterGain);
        noise.start(now);
        noise.stop(now + 0.08);
      }

      // Melodic bass pluck on even beats
      if (beat % 2 === 0) {
        const bass = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(semitonesToHz(profile.rootFreq, transpose), now);
        bassGain.gain.setValueAtTime(0.001, now);
        bassGain.gain.linearRampToValueAtTime(0.18, now + 0.02);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        bass.connect(bassGain);
        bassGain.connect(this.filterNode);
        bass.start(now);
        bass.stop(now + 0.38);
      }

      // Bright arpeggio bell / electric-keys motif
      const noteSemi =
        profile.arpeggioIntervals[beat % profile.arpeggioIntervals.length];
      const chime = this.ctx.createOscillator();
      const chimeGain = this.ctx.createGain();
      chime.type = beat % 3 === 0 ? 'triangle' : 'sine';
      chime.frequency.setValueAtTime(
        semitonesToHz(profile.rootFreq * 2, noteSemi + transpose),
        now
      );

      chimeGain.gain.setValueAtTime(0.001, now);
      chimeGain.gain.linearRampToValueAtTime(0.125, now + 0.025);
      chimeGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.72);

      chime.connect(chimeGain);
      chimeGain.connect(this.filterNode);
      chime.start(now);
      chime.stop(now + 0.76);
    };

    const profile = SCORE_PROFILES[this.currentMood];
    triggerBeat();
    this.pulseTimer = window.setInterval(triggerBeat, profile.pulseIntervalMs);
  }

  private retuneDrones(profile: ScoreDefinition, transpose: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.droneOscillators.forEach((entry, idx) => {
      const interval = profile.chordIntervals[idx % profile.chordIntervals.length] ?? entry.interval;
      const targetFreq = semitonesToHz(profile.rootFreq, interval + (entry.isBase ? transpose : transpose % 7));
      entry.osc.frequency.setTargetAtTime(targetFreq, now, 0.28);
    });
  }

  public start(mood: CinemaScoreMood): void {
    // If already running, smoothly modulate instead of tearing down AudioContext
    if (this.playing && this.ctx && this.masterGain && this.filterNode) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.switchMood(mood);
      return;
    }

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
      ctx.currentTime + 0.65
    );

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    const profile = SCORE_PROFILES[mood];
    lowpass.frequency.setValueAtTime(profile.filterBaseHz, ctx.currentTime);
    lowpass.Q.setValueAtTime(2.0, ctx.currentTime);

    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.28;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.32;
    const delayMix = ctx.createGain();
    delayMix.gain.value = 0.26;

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
    this.currentMood = mood;
    this.activeTranspose = 0;

    // 1. Warm harmonic pad voices
    profile.chordIntervals.forEach((semi, idx) => {
      const osc = ctx.createOscillator();
      const voiceGain = ctx.createGain();

      osc.type = idx === 0 ? 'sawtooth' : idx % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(semitonesToHz(profile.rootFreq, semi), ctx.currentTime);
      osc.detune.setValueAtTime((idx - 2) * 5.5, ctx.currentTime);

      voiceGain.gain.setValueAtTime(idx === 0 ? 0.2 : 0.085, ctx.currentTime);
      osc.connect(voiceGain);
      voiceGain.connect(lowpass);
      osc.start();
      this.droneOscillators.push({ osc, interval: semi, isBase: idx === 0 });
    });

    // 2. Smooth filter breathing
    const runSwell = () => {
      if (!this.ctx || !this.filterNode || !this.playing) return;
      const p = SCORE_PROFILES[this.currentMood];
      const now = this.ctx.currentTime;
      this.filterNode.frequency.cancelScheduledValues(now);
      this.filterNode.frequency.setValueAtTime(
        Math.max(180, this.filterNode.frequency.value),
        now
      );
      this.filterNode.frequency.exponentialRampToValueAtTime(p.filterPeakHz, now + 2.4);
      this.filterNode.frequency.exponentialRampToValueAtTime(p.filterBaseHz, now + 5.2);
    };
    runSwell();
    this.swellTimer = window.setInterval(runSwell, 5400);

    // 3. Groove & melodic accompaniment loop
    this.schedulePulseLoop();
  }

  public switchMood(mood: CinemaScoreMood): void {
    const prevMood = this.currentMood;
    this.currentMood = mood;
    if (!this.playing || !this.ctx || !this.filterNode) return;

    const profile = SCORE_PROFILES[mood];
    this.retuneDrones(profile, this.activeTranspose);

    if (prevMood !== mood) {
      this.schedulePulseLoop();
    }
  }

  /**
   * Plays a synced musical cue whenever a project or slide moves onto the Flash stage.
   */
  public playMovementCue(
    projectIndex: number,
    mood: CinemaScoreMood,
    kind: 'project' | 'slide' = 'project'
  ): void {
    if (!this.playing || !this.ctx || !this.filterNode || !this.masterGain) {
      return;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.activeTranspose = (projectIndex * 2) % 7;
    this.switchMood(mood);

    const profile = SCORE_PROFILES[mood];
    const now = this.ctx.currentTime;

    // Brighten the soundtrack filter briefly in sync with visual motion
    this.filterNode.frequency.cancelScheduledValues(now);
    this.filterNode.frequency.setValueAtTime(
      Math.max(profile.filterBaseHz, this.filterNode.frequency.value),
      now
    );
    this.filterNode.frequency.exponentialRampToValueAtTime(
      Math.min(2600, profile.filterPeakHz * (kind === 'project' ? 1.45 : 1.18)),
      now + 0.18
    );
    this.filterNode.frequency.exponentialRampToValueAtTime(
      profile.filterBaseHz,
      now + 1.65
    );

    if (kind === 'slide') {
      // Gentle crystalline sparkle accent on inner scene motion
      const note = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      note.type = 'sine';
      note.frequency.setValueAtTime(
        semitonesToHz(profile.rootFreq * 4, profile.arpeggioIntervals[1] + this.activeTranspose),
        now
      );
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);
      note.connect(g);
      g.connect(this.filterNode);
      note.start(now);
      note.stop(now + 0.58);
      return;
    }

    // Full rising 3-note Flash transition flourish + warm impact on every project movement
    const flourishSemis = [
      profile.arpeggioIntervals[0],
      profile.arpeggioIntervals[2],
      profile.arpeggioIntervals[3] + 12,
    ];

    flourishSemis.forEach((semi, idx) => {
      if (!this.ctx || !this.filterNode) return;
      const t = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(
        semitonesToHz(profile.rootFreq * 2, semi + this.activeTranspose),
        t
      );
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(idx === 2 ? 0.16 : 0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.85);
      osc.connect(gain);
      gain.connect(this.filterNode);
      osc.start(t);
      osc.stop(t + 0.9);
    });

    // Soft transition whoosh breath synced to slide entrance
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(this.ctx);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(2100, now + 0.22);
    bp.Q.setValueAtTime(1.8, now);
    const whooshGain = this.ctx.createGain();
    whooshGain.gain.setValueAtTime(0.0001, now);
    whooshGain.gain.linearRampToValueAtTime(0.055, now + 0.05);
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    noise.connect(bp);
    bp.connect(whooshGain);
    whooshGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.28);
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
    for (const entry of this.droneOscillators) {
      try {
        entry.osc.stop();
        entry.osc.disconnect();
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
