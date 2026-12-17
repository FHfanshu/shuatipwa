// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SOUND_PACKS,
  getSoundSettings,
  playSound,
  resetSoundServiceForTests,
  saveSoundSettings,
  subscribeSoundSettings,
} from '../../src/services/soundService';

describe('soundService', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetSoundServiceForTests();
  });

  it('exposes 6 sound packs including normal, global meme, and cn brainrot packs', () => {
    expect(SOUND_PACKS.map(p => p.id)).toEqual([
      'copper',
      'mechanical',
      'arcade',
      'roblox',
      'brainrot',
      'cn-brainrot',
    ]);
  });

  it('loads safe defaults and persists updates with volume clamping', () => {
    expect(getSoundSettings()).toEqual({
      enabled: false,
      packId: 'copper',
      volume: 0.75,
    });

    const updated = saveSoundSettings({
      enabled: true,
      packId: 'brainrot',
      volume: 1.8,
    });
    expect(updated).toEqual({
      enabled: true,
      packId: 'brainrot',
      volume: 1,
    });

    resetSoundServiceForTests();
    expect(getSoundSettings()).toEqual(updated);

    const clampedLow = saveSoundSettings({ volume: 0.01 });
    expect(clampedLow.volume).toBe(0.1);
  });

  it('notifies subscribers on settings change', () => {
    const listener = vi.fn();
    const unsub = subscribeSoundSettings(listener);
    saveSoundSettings({ enabled: true, packId: 'roblox' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({
      enabled: true,
      packId: 'roblox',
      volume: 0.75,
    });
    unsub();
    saveSoundSettings({ enabled: false });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('safely no-ops playSound in environments without AudioContext', () => {
    expect(() => playSound('correct')).not.toThrow();
    expect(() => playSound('wrong', { packId: 'brainrot', force: true })).not.toThrow();
    expect(() => playSound('streak', { packId: 'roblox', force: true, streak: 5 })).not.toThrow();
  });
});
