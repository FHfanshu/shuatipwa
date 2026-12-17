import { useEffect, useState } from 'react';
import Icon from './Icon';
import {
  SOUND_PACKS,
  getSoundSettings,
  playSound,
  preloadSoundPack,
  saveSoundSettings,
  subscribeSoundSettings,
  type SoundEvent,
  type SoundPackId,
  type SoundSettings,
} from '../services/soundService';

const TAG_STYLES: Record<'normal' | 'chill' | 'game' | 'meme', string> = {
  normal: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-500',
  chill: 'border-sky-500/25 bg-sky-500/10 text-sky-500',
  game: 'border-amber-500/30 bg-amber-500/10 text-amber-500',
  meme: 'border-rose-500/30 bg-rose-500/10 text-rose-500',
};

const PREVIEW_ITEMS: { event: SoundEvent; label: string; streak?: number }[] = [
  { event: 'tap', label: '点选' },
  { event: 'correct', label: '答对', streak: 2 },
  { event: 'wrong', label: '答错' },
  { event: 'streak', label: '连击' },
  { event: 'complete', label: '结算' },
];

export default function SoundSettingsSection() {
  const [settings, setSettings] = useState<SoundSettings>(() => getSoundSettings());
  const [previewEvent, setPreviewEvent] = useState<SoundEvent | null>(null);

  useEffect(() => subscribeSoundSettings(setSettings), []);

  const toggleEnabled = () => {
    const next = saveSoundSettings({ enabled: !settings.enabled });
    if (next.enabled) {
      playSound('correct', { packId: next.packId, force: true, streak: 1 });
    }
  };

  const handleSelectPack = (packId: SoundPackId) => {
    saveSoundSettings({ packId });
    preloadSoundPack(packId);
    playSound('correct', { packId, force: true, streak: 1 });
  };

  const handlePreview = (event: SoundEvent, streak?: number) => {
    setPreviewEvent(event);
    playSound(event, { packId: settings.packId, force: true, streak });
    window.setTimeout(() => {
      setPreviewEvent(curr => (curr === event ? null : curr));
    }, 260);
  };

  return (
    <div>
      <div className="px-4 pb-2 pt-5">
        <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">刷题音效</span>
      </div>
      <div className="bg-bg-card rounded-xl border border-border-subtle divide-y divide-border-subtle">
        {/* 总开关 */}
        <div className="w-full flex items-center gap-3.5 px-5 py-4">
          <div className="w-9 h-9 rounded-xl bg-copper-glow flex items-center justify-center shrink-0">
            <Icon name={settings.enabled ? 'volume-2' : 'volume-x'} size={16} className="text-copper" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-text-primary">答题反馈音效</div>
            <div className="text-xs text-text-muted mt-0.5 truncate">
              {settings.enabled ? '刷题页顶部栏可随时一键静音' : '默认关闭，开启后支持连击升调与整活音效'}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            aria-label="开关刷题音效"
            onClick={toggleEnabled}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              settings.enabled ? 'bg-accent' : 'bg-bg-secondary border border-border-default'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                settings.enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* 音量调节 */}
        <div className="px-5 py-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-text-secondary">音量</span>
            <span className="font-mono text-text-muted tabular-nums">{Math.round(settings.volume * 100)}%</span>
          </div>
          <input
            type="range"
            aria-label="音效音量"
            min={0.1}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={e => saveSoundSettings({ volume: Number(e.target.value) })}
            className="w-full accent-[var(--color-accent)] cursor-pointer"
          />
        </div>

        {/* 音效包选择 */}
        <div className="px-5 py-4 space-y-2.5">
          <div className="text-xs font-medium text-text-secondary">音效包</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SOUND_PACKS.map(pack => {
              const active = settings.packId === pack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => handleSelectPack(pack.id)}
                  className={`relative text-left rounded-xl border-2 px-3.5 py-3 transition-all active:scale-[0.98] ${
                    active
                      ? 'border-accent bg-accent/5 shadow-sm'
                      : 'border-border-subtle bg-bg-card hover:border-border-default'
                  }`}
                >
                  <div className="flex items-center gap-2 pr-5">
                    <span className={`text-sm font-semibold ${active ? 'text-accent' : 'text-text-primary'}`}>
                      {pack.name}
                    </span>
                    <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${TAG_STYLES[pack.tagTone]}`}>
                      {pack.tag}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-text-muted leading-relaxed">
                    {pack.description}
                  </p>
                  {active && (
                    <div className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-accent flex items-center justify-center">
                      <Icon name="check" size={10} className="text-white" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 试听区 */}
        <div className="px-5 py-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-text-secondary">试听当前音效包</span>
            <span className="text-[11px] text-text-muted">脑腐包每次点会随机抽梗</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PREVIEW_ITEMS.map(item => {
              const pulsing = previewEvent === item.event;
              return (
                <button
                  key={item.event}
                  type="button"
                  onClick={() => handlePreview(item.event, item.streak)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                    pulsing
                      ? 'border-accent bg-accent text-white'
                      : 'border-border-subtle bg-bg-secondary text-text-secondary hover:border-accent/40 hover:text-accent'
                  }`}
                >
                  <Icon name="play" size={11} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
