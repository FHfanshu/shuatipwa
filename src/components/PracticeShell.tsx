import type { ReactNode } from 'react';
import Icon from './Icon';

interface PracticeShellProps {
  modeLabel: string;
  modeIcon: string;
  typeLabel?: string;
  progressText: string;
  progressRatio: number;
  onBack: () => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  children: ReactNode;
  footer: ReactNode;
}

export function PracticeShell({
  modeLabel,
  modeIcon,
  typeLabel,
  progressText,
  progressRatio,
  onBack,
  soundEnabled,
  onToggleSound,
  children,
  footer,
}: PracticeShellProps) {
  return (
    <div className="flex flex-col h-dvh bg-bg-primary max-w-3xl mx-auto">
      {/* 顶部栏 */}
      <header className="bg-bg-card/80 backdrop-blur-md border-b border-border-subtle shrink-0">
        <div className="flex items-center justify-between px-3 py-2.5 gap-2">
          <button
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-text-secondary transition-all hover:bg-bg-secondary hover:text-accent active:scale-[0.95] shrink-0"
            aria-label="返回"
          >
            <Icon name="arrow-left" size={18} />
          </button>

          {/* 中间：模式标签 */}
          <div className="flex items-center gap-1.5 rounded-full bg-copper-glow border border-copper/15 px-3 py-1 shrink-0 max-w-[60%]">
            <Icon name={modeIcon} size={13} className="text-copper shrink-0" />
            <span className="text-xs font-semibold text-copper truncate">
              {modeLabel}{typeLabel ? ` · ${typeLabel}` : ''}
            </span>
          </div>

          {/* 右侧：进度 + 音效开关 */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundEnabled ? '静音刷题音效' : '开启刷题音效'}
                title={soundEnabled ? '静音' : '开启音效'}
                className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all hover:bg-bg-secondary active:scale-[0.95] ${
                  soundEnabled ? 'text-copper' : 'text-text-muted'
                }`}
              >
                <Icon name={soundEnabled ? 'volume-2' : 'volume-x'} size={16} />
              </button>
            )}
            <div className="text-xs font-medium text-text-muted tabular-nums text-right">
              {progressText}
            </div>
          </div>
        </div>

        {/* 进度条 */}
        <div className="h-0.5 bg-border-subtle">
          <div
            className="h-full bg-gradient-to-r from-copper to-copper-light transition-all duration-500 ease-[var(--ease-out-expo)]"
            style={{ width: `${progressRatio * 100}%` }}
          />
        </div>
      </header>

      {/* 内容区 */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 min-h-0 scrollbar-hide">
        {children}
      </div>

      {/* 底部栏 */}
      <footer className="bg-bg-card/80 backdrop-blur-md border-t border-border-subtle px-3 pt-2.5 pb-5 flex items-center gap-2 shrink-0 safe-area-bottom">
        {footer}
      </footer>
    </div>
  );
}

interface PracticeNavButtonProps {
  direction: 'prev' | 'next';
  disabled?: boolean;
  onClick: () => void;
  variant?: 'secondary' | 'primary' | 'finish';
  children: ReactNode;
}

export function PracticeNavButton({
  direction,
  disabled,
  onClick,
  variant = 'secondary',
  children,
}: PracticeNavButtonProps) {
  const base = 'rounded-xl text-sm font-medium flex items-center gap-1.5 transition-all active:scale-[0.96] disabled:pointer-events-none shrink-0';
  const styles = {
    secondary: 'h-10 w-10 justify-center bg-bg-secondary text-text-secondary disabled:opacity-25',
    primary: 'btn-sheen h-10 px-5 bg-accent text-white disabled:opacity-25 active:bg-accent-hover',
    finish: 'btn-sheen h-10 px-6 bg-accent text-white active:bg-accent-hover font-semibold',
  };

  const isIconOnly = variant === 'secondary';

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${styles[variant]}`}
      aria-label={isIconOnly ? (direction === 'prev' ? '上一题' : '下一题') : undefined}
    >
      {direction === 'prev' && <Icon name="arrow-left" size={18} />}
      {!isIconOnly && children}
      {direction === 'next' && <Icon name="arrow-right" size={18} />}
    </button>
  );
}

interface PracticeProgressCenterProps {
  progressRatio: number;
}

export function PracticeProgressCenter({ progressRatio }: PracticeProgressCenterProps) {
  return (
    <div className="flex-1 flex items-center justify-center px-1 min-w-0">
      <div className="w-full h-1.5 bg-border-subtle rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-copper to-copper-light rounded-full transition-all duration-500 ease-[var(--ease-out-expo)]"
          style={{ width: `${progressRatio * 100}%` }}
        />
      </div>
    </div>
  );
}

interface PracticeEmptyStateProps {
  icon: string;
  title: string;
  subtitle: string;
  iconColor?: 'copper' | 'emerald' | 'muted';
  onBack: () => void;
}

export function PracticeEmptyState({
  icon,
  title,
  subtitle,
  iconColor = 'muted',
  onBack,
}: PracticeEmptyStateProps) {
  const colorMap = {
    copper: 'border-copper/20 bg-copper-glow text-copper',
    emerald: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-500',
    muted: 'border-border-subtle bg-bg-secondary text-text-muted',
  };

  return (
    <div className="px-5 pt-5">
      <button
        onClick={onBack}
        className="flex items-center gap-1 text-sm font-medium text-accent transition-opacity hover:opacity-80 active:scale-[0.97] mb-6"
      >
        <Icon name="arrow-left" size={16} /> 返回
      </button>
      <div className="flex flex-col items-center justify-center h-[55vh] animate-fade-scale">
        <div className={`flex h-20 w-20 items-center justify-center rounded-3xl border shadow-raised mb-5 ${colorMap[iconColor]}`}>
          <Icon name={icon} size={36} />
        </div>
        <h2 className="font-display text-xl font-semibold text-text-primary">{title}</h2>
        <p className="mt-2 text-sm text-text-secondary">{subtitle}</p>
      </div>
    </div>
  );
}

interface PracticeLoadingProps {
  text?: string;
}

export function PracticeLoading({ text = '加载中' }: PracticeLoadingProps) {
  return (
    <div className="flex flex-col items-center justify-center h-64 gap-3">
      <div className="h-8 w-8 rounded-full border-2 border-copper/20 border-t-copper animate-spin" />
      <div className="text-sm text-text-muted">{text}</div>
    </div>
  );
}

interface PracticeErrorStateProps {
  error: string;
  onRetry: () => void;
  onBack: () => void;
}

export function PracticeErrorState({ error, onRetry, onBack }: PracticeErrorStateProps) {
  return (
    <div className="px-5 pt-5">
      <button
        onClick={onBack}
        className="flex items-center gap-1 text-sm font-medium text-accent transition-opacity hover:opacity-80 active:scale-[0.97] mb-6"
      >
        <Icon name="arrow-left" size={16} /> 返回
      </button>
      <div className="flex flex-col items-center justify-center h-[55vh] animate-fade-scale">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-red-500/20 bg-red-500/10 text-red-500 shadow-raised mb-5">
          <Icon name="alert-circle" size={36} />
        </div>
        <div className="text-lg font-medium text-text-secondary text-center max-w-[18rem]">{error}</div>
        <button
          onClick={onRetry}
          className="btn-sheen mt-6 px-6 py-2.5 bg-accent text-white rounded-xl text-sm font-semibold active:bg-accent-hover active:scale-[0.98] transition-all"
        >
          重试
        </button>
      </div>
    </div>
  );
}
