export type SoundEvent = 'tap' | 'correct' | 'wrong' | 'streak' | 'complete';

export type SoundPackId = 'copper' | 'mechanical' | 'arcade' | 'roblox' | 'brainrot';

export interface SoundPackMeta {
  id: SoundPackId;
  name: string;
  tag: string;
  tagTone: 'normal' | 'chill' | 'game' | 'meme';
  description: string;
  /** Optional audio sample paths under `public/` (relative to Vite BASE_URL). */
  samples?: Partial<Record<SoundEvent, string[]>>;
}

export const SOUND_PACKS: SoundPackMeta[] = [
  {
    id: 'copper',
    name: '清脆铜铃',
    tag: '正常',
    tagTone: 'normal',
    description: '温润清脆的纸墨铜铃反馈，连对自动升调，自习室友好',
  },
  {
    id: 'mechanical',
    name: '机械解压',
    tag: '解压',
    tagTone: 'chill',
    description: '清脆青轴咔哒与麻将落子手感，深夜刷题极度上头',
  },
  {
    id: 'arcade',
    name: '复古街机',
    tag: '游戏',
    tagTone: 'game',
    description: '8-bit 吃金币、掉坑滑音与 1-UP 连击过关号角',
  },
  {
    id: 'roblox',
    name: '罗布乐思',
    tag: '鬼畜',
    tagTone: 'meme',
    description: '经典 Oof 灵魂闷哼、弹簧 Coil 弹跳与吃钱叮当',
    samples: {
      correct: ['sounds/roblox/correct.mp3'],
      wrong: ['sounds/roblox/oof.mp3'],
      streak: ['sounds/roblox/streak.mp3'],
      complete: ['sounds/roblox/complete.mp3'],
    },
  },
  {
    id: 'brainrot',
    name: '极品脑腐',
    tag: '脑腐',
    tagTone: 'meme',
    description: '随机池轰炸：铁管落地、Vine Boom、Oof、67 节奏与木鱼三连',
    samples: {
      correct: ['sounds/brainrot/correct-1.mp3', 'sounds/brainrot/correct-2.mp3'],
      wrong: [
        'sounds/brainrot/metal-pipe.mp3',
        'sounds/brainrot/vine-boom.mp3',
        'sounds/brainrot/oof.mp3',
      ],
      streak: ['sounds/brainrot/67.mp3', 'sounds/brainrot/bing-chilling.mp3'],
      complete: ['sounds/brainrot/complete.mp3'],
    },
  },
];

export function isValidSoundPackId(value: unknown): value is SoundPackId {
  return typeof value === 'string' && SOUND_PACKS.some(p => p.id === value);
}

export function getSoundPackMeta(packId: SoundPackId): SoundPackMeta {
  return SOUND_PACKS.find(p => p.id === packId) ?? SOUND_PACKS[0];
}

// ── Web Audio Synth Helpers ──

const PENTATONIC_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16];

function streakRatio(streak: number): number {
  const step = Math.max(0, Math.min(streak - 1, PENTATONIC_SEMITONES.length - 1));
  return Math.pow(2, PENTATONIC_SEMITONES[step] / 12);
}

function playTone(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    type: OscillatorType;
    freq: number;
    endFreq?: number;
    start: number;
    duration: number;
    gain: number;
    attack?: number;
  }
) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.freq, opts.start);
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), opts.start + opts.duration);
  }

  const attack = opts.attack ?? 0.008;
  env.gain.setValueAtTime(0.0001, opts.start);
  env.gain.linearRampToValueAtTime(opts.gain, opts.start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

  osc.connect(env);
  env.connect(dest);
  osc.start(opts.start);
  osc.stop(opts.start + opts.duration + 0.02);
}

function playNoiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    start: number;
    duration: number;
    gain: number;
    filterType: BiquadFilterType;
    filterFreq: number;
    q?: number;
  }
) {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * opts.duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.frequency.setValueAtTime(opts.filterFreq, opts.start);
  if (opts.q !== undefined) filter.Q.setValueAtTime(opts.q, opts.start);

  const env = ctx.createGain();
  env.gain.setValueAtTime(opts.gain, opts.start);
  env.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

  src.connect(filter);
  filter.connect(env);
  env.connect(dest);
  src.start(opts.start);
  src.stop(opts.start + opts.duration + 0.01);
}

/** Synthesized Metal Pipe falling clank (inharmonic metallic partials + ring). */
function playMetalPipeSynth(ctx: AudioContext, dest: AudioNode, now: number) {
  const partials = [
    { freq: 618, dur: 0.65, gain: 0.34 },
    { freq: 1142, dur: 0.58, gain: 0.28 },
    { freq: 1715, dur: 0.48, gain: 0.22 },
    { freq: 2430, dur: 0.38, gain: 0.16 },
    { freq: 3390, dur: 0.28, gain: 0.11 },
  ];
  playNoiseBurst(ctx, dest, {
    start: now,
    duration: 0.045,
    gain: 0.45,
    filterType: 'bandpass',
    filterFreq: 2200,
    q: 1.8,
  });
  for (const p of partials) {
    playTone(ctx, dest, {
      type: 'triangle',
      freq: p.freq,
      endFreq: p.freq * 0.992,
      start: now,
      duration: p.dur,
      gain: p.gain,
      attack: 0.003,
    });
  }
  // Second mini bounce for authentic dropped-pipe feel
  const bounce = now + 0.11;
  for (const p of partials.slice(0, 3)) {
    playTone(ctx, dest, {
      type: 'sine',
      freq: p.freq * 1.01,
      start: bounce,
      duration: p.dur * 0.6,
      gain: p.gain * 0.45,
      attack: 0.003,
    });
  }
}

/** Synthesized Vine Boom (heavy 808 sub drop + punch). */
function playVineBoomSynth(ctx: AudioContext, dest: AudioNode, now: number) {
  playTone(ctx, dest, {
    type: 'sine',
    freq: 135,
    endFreq: 34,
    start: now,
    duration: 0.58,
    gain: 0.85,
    attack: 0.004,
  });
  playTone(ctx, dest, {
    type: 'triangle',
    freq: 92,
    endFreq: 28,
    start: now,
    duration: 0.42,
    gain: 0.42,
    attack: 0.004,
  });
  playNoiseBurst(ctx, dest, {
    start: now,
    duration: 0.06,
    gain: 0.35,
    filterType: 'lowpass',
    filterFreq: 420,
  });
}

/** Synthesized Roblox-inspired "Oof" formant drop. */
function playOofSynth(ctx: AudioContext, dest: AudioNode, now: number) {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(275, now);
  osc.frequency.exponentialRampToValueAtTime(148, now + 0.19);
  osc.frequency.exponentialRampToValueAtTime(118, now + 0.31);

  const formant = ctx.createBiquadFilter();
  formant.type = 'bandpass';
  formant.frequency.setValueAtTime(580, now);
  formant.frequency.exponentialRampToValueAtTime(340, now + 0.28);
  formant.Q.setValueAtTime(3.2, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(0.62, now + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

  osc.connect(formant);
  formant.connect(env);
  env.connect(dest);
  osc.start(now);
  osc.stop(now + 0.36);
}

/** Synthesized bouncy Roblox Speed/Gravity Coil boing. */
function playCoilBoingSynth(ctx: AudioContext, dest: AudioNode, now: number, ratio = 1) {
  playTone(ctx, dest, {
    type: 'sine',
    freq: 290 * ratio,
    endFreq: 860 * ratio,
    start: now,
    duration: 0.14,
    gain: 0.36,
    attack: 0.006,
  });
  playTone(ctx, dest, {
    type: 'triangle',
    freq: 520 * ratio,
    endFreq: 1180 * ratio,
    start: now + 0.05,
    duration: 0.16,
    gain: 0.24,
    attack: 0.006,
  });
}

/** Synthesized "6-7" two-beat punchy meme cadence. */
function playSixSevenSynth(ctx: AudioContext, dest: AudioNode, now: number) {
  // Beat 1: "SIX"
  playTone(ctx, dest, { type: 'sawtooth', freq: 392, endFreq: 466, start: now, duration: 0.14, gain: 0.34 });
  playTone(ctx, dest, { type: 'sine', freq: 110, endFreq: 55, start: now, duration: 0.16, gain: 0.52 });
  // Beat 2: "SEVEN!"
  const b2 = now + 0.17;
  playTone(ctx, dest, { type: 'sawtooth', freq: 523.25, endFreq: 698.46, start: b2, duration: 0.26, gain: 0.38 });
  playTone(ctx, dest, { type: 'sine', freq: 130, endFreq: 42, start: b2, duration: 0.32, gain: 0.62 });
}

/** Synthesized "Tung Tung Tung" rapid woodblock trio. */
function playTungTungSynth(ctx: AudioContext, dest: AudioNode, now: number) {
  const hits = [0, 0.1, 0.2];
  hits.forEach((offset, i) => {
    const base = 360 + i * 55;
    playTone(ctx, dest, {
      type: 'triangle',
      freq: base,
      endFreq: base * 0.72,
      start: now + offset,
      duration: 0.09,
      gain: 0.48,
      attack: 0.003,
    });
  });
  playTone(ctx, dest, {
    type: 'sine',
    freq: 660,
    endFreq: 990,
    start: now + 0.31,
    duration: 0.22,
    gain: 0.32,
  });
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function playSynthSound(
  ctx: AudioContext,
  dest: AudioNode,
  packId: SoundPackId,
  event: SoundEvent,
  streak = 1
) {
  const now = ctx.currentTime + 0.005;
  const ratio = streakRatio(streak);

  if (packId === 'copper') {
    switch (event) {
      case 'tap':
        playTone(ctx, dest, { type: 'sine', freq: 680, endFreq: 520, start: now, duration: 0.04, gain: 0.18, attack: 0.003 });
        return;
      case 'correct':
        playTone(ctx, dest, { type: 'sine', freq: 523.25 * ratio, start: now, duration: 0.15, gain: 0.28 });
        playTone(ctx, dest, { type: 'triangle', freq: 659.25 * ratio, start: now + 0.065, duration: 0.22, gain: 0.26 });
        return;
      case 'wrong':
        playTone(ctx, dest, { type: 'triangle', freq: 240, endFreq: 195, start: now, duration: 0.14, gain: 0.26 });
        playTone(ctx, dest, { type: 'sine', freq: 185, endFreq: 150, start: now + 0.08, duration: 0.18, gain: 0.24 });
        return;
      case 'streak':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          playTone(ctx, dest, { type: 'sine', freq: f, start: now + i * 0.065, duration: 0.22, gain: 0.24 });
        });
        return;
      case 'complete':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          playTone(ctx, dest, { type: 'triangle', freq: f, start: now + i * 0.08, duration: 0.34, gain: 0.26 });
        });
        return;
    }
  }

  if (packId === 'mechanical') {
    switch (event) {
      case 'tap':
        playNoiseBurst(ctx, dest, { start: now, duration: 0.022, gain: 0.34, filterType: 'highpass', filterFreq: 1800 });
        playTone(ctx, dest, { type: 'triangle', freq: 1200, endFreq: 380, start: now, duration: 0.025, gain: 0.2, attack: 0.002 });
        return;
      case 'correct':
        playNoiseBurst(ctx, dest, { start: now, duration: 0.025, gain: 0.36, filterType: 'bandpass', filterFreq: 2600, q: 1.5 });
        playTone(ctx, dest, { type: 'sine', freq: 880 * ratio, start: now + 0.02, duration: 0.14, gain: 0.24, attack: 0.004 });
        return;
      case 'wrong':
        playNoiseBurst(ctx, dest, { start: now, duration: 0.04, gain: 0.38, filterType: 'lowpass', filterFreq: 520 });
        playTone(ctx, dest, { type: 'triangle', freq: 190, endFreq: 115, start: now + 0.01, duration: 0.16, gain: 0.3, attack: 0.003 });
        return;
      case 'streak':
        [0, 0.075, 0.15].forEach((off, i) => {
          playNoiseBurst(ctx, dest, { start: now + off, duration: 0.025, gain: 0.36, filterType: 'bandpass', filterFreq: 2400 + i * 400 });
          playTone(ctx, dest, { type: 'triangle', freq: 720 + i * 180, start: now + off, duration: 0.12, gain: 0.24, attack: 0.003 });
        });
        return;
      case 'complete':
        [0, 0.06, 0.12, 0.2].forEach((off, i) => {
          playNoiseBurst(ctx, dest, { start: now + off, duration: 0.022, gain: 0.32, filterType: 'highpass', filterFreq: 1900 });
          playTone(ctx, dest, { type: 'sine', freq: 587.33 * Math.pow(2, (i * 2) / 12), start: now + off, duration: 0.22, gain: 0.24 });
        });
        return;
    }
  }

  if (packId === 'arcade') {
    switch (event) {
      case 'tap':
        playTone(ctx, dest, { type: 'square', freq: 740, endFreq: 880, start: now, duration: 0.035, gain: 0.12, attack: 0.002 });
        return;
      case 'correct':
        playTone(ctx, dest, { type: 'square', freq: 987.77 * ratio, start: now, duration: 0.075, gain: 0.16, attack: 0.002 });
        playTone(ctx, dest, { type: 'square', freq: 1318.51 * ratio, start: now + 0.07, duration: 0.22, gain: 0.16, attack: 0.002 });
        return;
      case 'wrong':
        playTone(ctx, dest, { type: 'sawtooth', freq: 330, endFreq: 130, start: now, duration: 0.26, gain: 0.22, attack: 0.004 });
        return;
      case 'streak':
        [659.25, 783.99, 1318.51, 1046.5, 1174.66, 1567.98].forEach((f, i) => {
          playTone(ctx, dest, { type: 'square', freq: f, start: now + i * 0.055, duration: 0.09, gain: 0.15, attack: 0.002 });
        });
        return;
      case 'complete':
        [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => {
          const isLast = i === 5;
          playTone(ctx, dest, {
            type: 'square',
            freq: f,
            start: now + i * 0.085,
            duration: isLast ? 0.36 : 0.09,
            gain: 0.15,
            attack: 0.002,
          });
        });
        return;
    }
  }

  if (packId === 'roblox') {
    switch (event) {
      case 'tap':
        playTone(ctx, dest, { type: 'triangle', freq: 920, endFreq: 620, start: now, duration: 0.032, gain: 0.22, attack: 0.002 });
        return;
      case 'correct':
        playCoilBoingSynth(ctx, dest, now, ratio);
        return;
      case 'wrong':
        playOofSynth(ctx, dest, now);
        return;
      case 'streak':
        playCoilBoingSynth(ctx, dest, now, 1.15);
        playTone(ctx, dest, { type: 'sine', freq: 1174.66, start: now + 0.14, duration: 0.24, gain: 0.28 });
        return;
      case 'complete':
        playCoilBoingSynth(ctx, dest, now, 1);
        [659.25, 880, 1174.66].forEach((f, i) => {
          playTone(ctx, dest, { type: 'triangle', freq: f, start: now + 0.12 + i * 0.08, duration: 0.28, gain: 0.28 });
        });
        return;
    }
  }

  // brainrot: randomized chaotic pool
  switch (event) {
    case 'tap': {
      const f = 520 + Math.random() * 260;
      playTone(ctx, dest, { type: 'sine', freq: f, endFreq: f * 1.45, start: now, duration: 0.045, gain: 0.22, attack: 0.003 });
      return;
    }
    case 'correct':
      pickRandom([
        // Rizz smooth slide
        () => {
          playTone(ctx, dest, { type: 'sine', freq: 340 * ratio, endFreq: 680 * ratio, start: now, duration: 0.18, gain: 0.32 });
          playTone(ctx, dest, { type: 'triangle', freq: 510 * ratio, endFreq: 1020 * ratio, start: now + 0.07, duration: 0.2, gain: 0.24 });
        },
        // Yippee chirpy trio
        () => {
          [660, 880, 1180].forEach((f, i) => {
            playTone(ctx, dest, { type: 'triangle', freq: f * ratio, start: now + i * 0.05, duration: 0.11, gain: 0.26, attack: 0.004 });
          });
        },
        // Coil pop
        () => playCoilBoingSynth(ctx, dest, now, ratio),
      ])();
      return;
    case 'wrong':
      pickRandom([
        () => playMetalPipeSynth(ctx, dest, now),
        () => playVineBoomSynth(ctx, dest, now),
        () => playOofSynth(ctx, dest, now),
      ])();
      return;
    case 'streak':
      pickRandom([
        () => playSixSevenSynth(ctx, dest, now),
        () => playTungTungSynth(ctx, dest, now),
      ])();
      return;
    case 'complete':
      pickRandom([
        () => {
          playSixSevenSynth(ctx, dest, now);
          playTone(ctx, dest, { type: 'triangle', freq: 1046.5, start: now + 0.42, duration: 0.3, gain: 0.26 });
        },
        () => {
          playVineBoomSynth(ctx, dest, now);
          [523.25, 659.25, 1046.5].forEach((f, i) => {
            playTone(ctx, dest, { type: 'triangle', freq: f, start: now + 0.15 + i * 0.08, duration: 0.28, gain: 0.26 });
          });
        },
      ])();
      return;
  }
}
