import {
  SOUND_PACKS,
  getSoundPackMeta,
  isValidSoundPackId,
  playSynthSound,
  type SoundEvent,
  type SoundPackId,
} from './soundPacks';

export { SOUND_PACKS, getSoundPackMeta, isValidSoundPackId };
export type { SoundEvent, SoundPackId };

export interface SoundSettings {
  enabled: boolean;
  packId: SoundPackId;
  /** 0.0 – 1.0 */
  volume: number;
}

const STORAGE_KEY = 'shuatipwa_sound_settings';

const DEFAULT_SETTINGS: SoundSettings = {
  enabled: false,
  packId: 'copper',
  volume: 0.75,
};

type SettingsListener = (settings: SoundSettings) => void;
const listeners = new Set<SettingsListener>();

let cachedSettings: SoundSettings | null = null;
let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let compressor: DynamicsCompressorNode | null = null;

// Sample cache: url -> AudioBuffer | null (null = known missing/failed, skip retrying)
const sampleCache = new Map<string, AudioBuffer | null>();
const sampleInFlight = new Map<string, Promise<AudioBuffer | null>>();

function clampVolume(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return DEFAULT_SETTINGS.volume;
  return Math.min(1, Math.max(0.1, Math.round(n * 100) / 100));
}

function loadFromStorage(): SoundSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<SoundSettings>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_SETTINGS.enabled,
      packId: isValidSoundPackId(parsed.packId) ? parsed.packId : DEFAULT_SETTINGS.packId,
      volume: clampVolume(parsed.volume),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function getSoundSettings(): SoundSettings {
  if (!cachedSettings) {
    cachedSettings = loadFromStorage();
  }
  return { ...cachedSettings };
}

export function saveSoundSettings(patch: Partial<SoundSettings>): SoundSettings {
  const prev = getSoundSettings();
  const next: SoundSettings = {
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : prev.enabled,
    packId: isValidSoundPackId(patch.packId) ? patch.packId : prev.packId,
    volume: patch.volume !== undefined ? clampVolume(patch.volume) : prev.volume,
  };
  cachedSettings = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  if (masterGain && audioCtx) {
    masterGain.gain.setTargetAtTime(next.volume, audioCtx.currentTime, 0.01);
  }
  listeners.forEach(fn => fn({ ...next }));
  return { ...next };
}

export function subscribeSoundSettings(listener: SettingsListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getAudioGraph(volume: number): { ctx: AudioContext; dest: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtx();
    compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;

    masterGain = audioCtx.createGain();
    masterGain.gain.value = volume;

    compressor.connect(masterGain);
    masterGain.connect(audioCtx.destination);
  } else if (masterGain) {
    masterGain.gain.setTargetAtTime(volume, audioCtx.currentTime, 0.01);
  }

  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }

  return { ctx: audioCtx, dest: compressor! };
}

function resolveAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relativePath.replace(/^\/+/, '')}`;
}

async function loadSampleBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  if (sampleCache.has(url)) return sampleCache.get(url) ?? null;
  const existing = sampleInFlight.get(url);
  if (existing) return existing;

  const task = (async () => {
    try {
      const resp = await fetch(url);
      if (!resp.ok) {
        sampleCache.set(url, null);
        return null;
      }
      const contentType = resp.headers.get('content-type') || '';
      // Avoid decoding SPA HTML fallback when sample file does not exist
      if (contentType.includes('text/html')) {
        sampleCache.set(url, null);
        return null;
      }
      const arrayBuf = await resp.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf);
      sampleCache.set(url, decoded);
      return decoded;
    } catch {
      sampleCache.set(url, null);
      return null;
    } finally {
      sampleInFlight.delete(url);
    }
  })();

  sampleInFlight.set(url, task);
  return task;
}

export interface PlaySoundOptions {
  /** Override pack (useful for Settings preview). */
  packId?: SoundPackId;
  /** Play even if sound is globally muted (Settings preview). */
  force?: boolean;
  /** Consecutive correct streak for pitch escalation. */
  streak?: number;
}

export function playSound(event: SoundEvent, options?: PlaySoundOptions): void {
  const settings = getSoundSettings();
  if (!options?.force && !settings.enabled) return;

  const graph = getAudioGraph(settings.volume);
  if (!graph) return;

  const packId = options?.packId ?? settings.packId;
  const streak = options?.streak ?? 1;
  const pack = getSoundPackMeta(packId);
  const sampleCandidates = pack.samples?.[event];

  if (sampleCandidates && sampleCandidates.length > 0 && typeof fetch === 'function') {
    const chosenRel = sampleCandidates[Math.floor(Math.random() * sampleCandidates.length)];
    const url = resolveAssetUrl(chosenRel);
    const cached = sampleCache.get(url);

    if (cached) {
      const src = graph.ctx.createBufferSource();
      src.buffer = cached;
      src.connect(graph.dest);
      src.start();
      return;
    }

    if (cached === undefined) {
      // Kick off background fetch for next play, immediately fall back to synth so there's 0ms lag
      void loadSampleBuffer(graph.ctx, url);
    }
  }

  playSynthSound(graph.ctx, graph.dest, packId, event, streak);
}

/** Reset cached state (for unit tests). */
export function resetSoundServiceForTests(): void {
  cachedSettings = null;
  listeners.clear();
  sampleCache.clear();
  sampleInFlight.clear();
  audioCtx = null;
  masterGain = null;
  compressor = null;
}
