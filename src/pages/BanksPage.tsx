import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { getAllBanks, renameBank, deleteBankCascade } from '../repositories/bankRepo';
import { getAllRecords, getRecordsByBankId } from '../repositories/recordRepo';
import { getAllQuestions, getQuestionsByBankId } from '../repositories/questionRepo';
import type { QuestionBank, QuestionType, PracticeMode, PracticeRecord } from '../types';
import Icon from '../components/Icon';

const modes: { mode: PracticeMode; icon: string; label: string; desc: string }[] = [
  { mode: 'sequential', icon: 'list', label: '顺序练习', desc: '从上次离开的地方继续' },
  { mode: 'random', icon: 'shuffle', label: '随机练习', desc: '可选随机题数' },
  { mode: 'wrong', icon: 'x-circle', label: '只刷错题', desc: '复习做错的题' },
  { mode: 'favorite', icon: 'star', label: '收藏题目', desc: '只看收藏的题' },
  { mode: 'exam', icon: 'exam', label: '模拟考试', desc: '完成后显示成绩' },
];

type ToastState = { type: 'success' | 'error'; text: string } | null;
type PracticeStartOptions = { examCount?: number; randomCount?: number };

export default function BanksPage() {
  const banks = useLiveQuery(() => getAllBanks());
  const records = useLiveQuery(() => getAllRecords());
  const allQuestions = useLiveQuery(() => getAllQuestions());
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [showModeModal, setShowModeModal] = useState<string | null>(null);
  const bankTypeCounts = useMemo(() => {
    if (!allQuestions) return {} as Record<string, Record<string, number>>;
    const map: Record<string, Record<string, number>> = {};
    for (const q of allQuestions) {
      if (!map[q.bankId]) map[q.bankId] = {};
      map[q.bankId][q.type] = (map[q.bankId][q.type] || 0) + 1;
    }
    return map;
  }, [allQuestions]);
  const [renameTarget, setRenameTarget] = useState<QuestionBank | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [renameSaving, setRenameSaving] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);

  const filteredBanks = useMemo(() => {
    if (!banks) return [];
    if (!search.trim()) return banks;
    const q = search.trim().toLowerCase();
    return banks.filter(b => b.name.toLowerCase().includes(q));
  }, [banks, search]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!banks) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-12 w-40 rounded-xl bg-bg-secondary animate-pulse" />
      </div>
    );
  }

  const startPractice = (bankId: string, mode: PracticeMode, typeFilter?: QuestionType, options?: PracticeStartOptions) => {
    setShowModeModal(null);
    const params = new URLSearchParams();
    if (typeFilter) params.set('type', typeFilter);
    if (options?.examCount) params.set('count', String(options.examCount));
    if (options?.randomCount) params.set('randomCount', String(options.randomCount));
    const qs = params.toString() ? `?${params.toString()}` : '';
    navigate(`/practice/${bankId}/${mode}${qs}`);
  };

  const openRename = (bank: QuestionBank) => {
    setRenameTarget(bank);
    setRenameValue(bank.name);
    setRenameError('');
  };

  const closeRename = () => {
    if (renameSaving) return;
    setRenameTarget(null);
    setRenameValue('');
    setRenameError('');
  };

  const submitRename = async (event: FormEvent) => {
    event.preventDefault();
    if (!renameTarget) return;

    const nextName = renameValue.trim();
    if (!nextName) {
      setRenameError('题库名称不能为空');
      return;
    }
    if (nextName === renameTarget.name) {
      closeRename();
      return;
    }

    setRenameSaving(true);
    setRenameError('');
    try {
      await renameBank(renameTarget.id, nextName);
      setToast({ type: 'success', text: '题库已重命名' });
      setRenameTarget(null);
      setRenameValue('');
    } catch (error) {
      setRenameError(error instanceof Error ? error.message : '重命名失败，请重试');
      setToast({ type: 'error', text: '重命名失败' });
    } finally {
      setRenameSaving(false);
    }
  };

  return (
    <div className="px-5 pt-5">
      <Toast toast={toast} />

      {/* Header */}
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0 pt-1">
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-text-primary">
            题库
          </h1>
          <p className="mt-1 text-[13px] text-text-muted tracking-wide">
            {banks.length} 个题库 · 点击开始练习
          </p>
        </div>
        <button
          onClick={() => navigate('/import')}
          className="group shrink-0 flex items-center gap-1.5 rounded-full border border-copper/30 bg-copper-glow px-3.5 py-2 text-xs font-semibold text-copper transition-all hover:bg-copper hover:text-white active:scale-[0.97]"
        >
          <Icon name="import" size={14} className="text-copper group-hover:text-white transition-colors" />
          导入
        </button>
      </header>

      {/* Search */}
      {banks.length > 0 && (
        <div className="mt-5">
          <div className="relative">
            <Icon name="list" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="搜索题库..."
              className="w-full pl-10 pr-4 py-2.5 border border-border-default rounded-xl text-sm bg-bg-card text-text-primary placeholder:text-text-muted focus:border-copper focus:ring-4 focus:ring-copper/10 focus:outline-none transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary"
              >
                <Icon name="x" size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bank list or empty state */}
      {banks.length === 0 ? (
        <EmptyState onImport={() => navigate('/import')} />
      ) : filteredBanks.length === 0 ? (
        <div className="mt-16 flex flex-col items-center text-center">
          <Icon name="book" size={40} className="text-text-muted mb-3" />
          <p className="text-sm text-text-secondary">没有找到「{search}」相关的题库</p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {filteredBanks.map((bank) => (
            <div
              key={bank.id}
              className=""
            >
              <BankCard
                bank={bank}
                records={records}
                typeCounts={bankTypeCounts[bank.id]}
                onStart={() => setShowModeModal(bank.id)}
                onRename={() => openRename(bank)}
                onDelete={async () => {
                  if (confirm(`确定删除「${bank.name}」？\n此操作不可撤销！`)) {
                    try {
                      await deleteBankCascade(bank.id);
                      setToast({ type: 'success', text: '题库已删除' });
                    } catch (err) {
                      console.error('删除题库失败:', err);
                      setToast({ type: 'error', text: '删除失败，请重试' });
                    }
                  }
                }}
              />
            </div>
          ))}
        </div>
      )}

      {showModeModal && (
        <ModeSheet
          bankId={showModeModal}
          onClose={() => setShowModeModal(null)}
          onSelect={(mode, typeFilter, options) => startPractice(showModeModal, mode, typeFilter, options)}
        />
      )}

      {renameTarget && (
        <RenameDialog
          bankName={renameTarget.name}
          value={renameValue}
          error={renameError}
          saving={renameSaving}
          onChange={value => {
            setRenameValue(value);
            if (renameError) setRenameError('');
          }}
          onClose={closeRename}
          onSubmit={submitRename}
        />
      )}
    </div>
  );
}

/* ── Bank Card ── */
function BankCard({
  bank,
  records,
  typeCounts,
  onStart,
  onRename,
  onDelete,
}: {
  bank: QuestionBank;
  records?: PracticeRecord[];
  typeCounts?: Record<string, number>;
  onStart: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  const stats = useMemo(() => {
    const bankRecords = records?.filter(record => (
      record.bankId === bank.id &&
      (record.status === 'correct' || record.status === 'wrong')
    )) ?? [];
    const correct = bankRecords.filter(record => record.status === 'correct').length;
    const wrong = bankRecords.filter(record => record.status === 'wrong').length;
    const uniqueAnswered = new Set(bankRecords.map(record => record.questionId)).size;
    const progress = bank.questionCount > 0 ? Math.round((uniqueAnswered / bank.questionCount) * 100) : 0;
    const accuracy = correct + wrong > 0 ? Math.round((correct / (correct + wrong)) * 100) : null;

    return { wrong, uniqueAnswered, progress, accuracy };
  }, [bank.id, bank.questionCount, records]);

  const updatedAt = new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
  }).format(bank.updatedAt);

  return (
    <article
      onClick={onStart}
      className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-raised transition-all duration-300 hover:border-copper/25 hover:shadow-elevated active:scale-[0.985]"
    >
      {/* Decorative corner accent */}
      <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-copper-glow opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      <div className="relative">
        {/* Top row: name + actions */}
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-semibold leading-snug text-text-primary line-clamp-2">
              {bank.name}
            </h3>
            {bank.description && (
              <p className="mt-1.5 text-xs leading-relaxed text-text-muted line-clamp-2">
                {bank.description}
              </p>
            )}
          </div>
          <div
            className="flex shrink-0 gap-0.5 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={onRename}
              className="rounded-lg p-1.5 text-text-muted transition-all hover:bg-bg-secondary hover:text-copper active:scale-95"
              aria-label={`重命名 ${bank.name}`}
            >
              <Icon name="pencil" size={15} />
            </button>
            <button
              onClick={onDelete}
              className="rounded-lg p-1.5 text-text-muted transition-all hover:bg-red-500/10 hover:text-red-500 active:scale-95"
              aria-label={`删除 ${bank.name}`}
            >
              <Icon name="trash" size={15} />
            </button>
          </div>
        </div>

        {/* Meta row */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-muted">
          <span>{updatedAt}</span>
          <span className="text-border-default">·</span>
          <span>{bank.questionCount} 题</span>
          {typeCounts && Object.keys(typeCounts).length > 1 && (
            <>
              <span className="text-border-default">·</span>
              <span>
                {typeCounts.single ? `${typeCounts.single}单选` : ''}
                {typeCounts.multiple ? ` ${typeCounts.multiple}多选` : ''}
                {typeCounts.judge ? ` ${typeCounts.judge}判断` : ''}
                {typeCounts.blank ? ` ${typeCounts.blank}填空` : ''}
                {typeCounts.short ? ` ${typeCounts.short}简答` : ''}
              </span>
            </>
          )}
          {stats.uniqueAnswered > 0 && (
            <>
              <span className="text-border-default">·</span>
              <span>已练 {stats.uniqueAnswered}</span>
            </>
          )}
          {stats.accuracy !== null && (
            <>
              <span className="text-border-default">·</span>
              <span>
                正确率{' '}
                <span className={stats.accuracy >= 80 ? 'text-sage font-medium' : stats.accuracy >= 60 ? 'text-copper font-medium' : 'text-red-500 font-medium'}>
                  {stats.accuracy}%
                </span>
              </span>
            </>
          )}
          {stats.wrong > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-red-500/8 px-2 py-0.5 text-[10px] font-medium text-red-500">
              {stats.wrong} 错
            </span>
          )}
        </div>

        {/* Progress bar + action */}
        <div className="mt-4 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-bg-secondary">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500 ease-out"
              style={{ width: `${Math.max(stats.progress, 2)}%` }}
            />
          </div>
          <button
            onClick={e => {
              e.stopPropagation();
              onStart();
            }}
            className="btn-sheen shrink-0 rounded-xl bg-copper px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-accent-hover hover:shadow-md active:scale-[0.97]"
          >
            练习
          </button>
        </div>
      </div>
    </article>
  );
}

/* ── Empty State ── */
function EmptyState({ onImport }: { onImport: () => void }) {
  return (
    <div className="mt-24 flex flex-col items-center text-center">
      <div className="relative mb-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-copper/20 bg-copper-glow text-copper">
          <Icon name="book" size={36} />
        </div>
        <div className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-border-subtle bg-bg-card shadow-sm">
          <Icon name="import" size={14} className="text-copper" />
        </div>
      </div>
      <h2 className="font-display text-2xl font-semibold text-text-primary">还没有题库</h2>
      <p className="mt-2.5 max-w-[20rem] text-sm leading-relaxed text-text-secondary">
        导入题库文件，所有数据仅保存在本地设备
      </p>
      <button
        onClick={onImport}
        className="btn-sheen mt-7 rounded-2xl bg-copper px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-copper/20 transition-all hover:bg-accent-hover hover:shadow-xl hover:shadow-copper/25 active:scale-[0.97]"
      >
        导入题库
      </button>
    </div>
  );
}

/* ── Mode Sheet ── */
const TYPE_OPTIONS: { type: QuestionType | ''; icon: string; label: string }[] = [
  { type: '', icon: 'list', label: '全部题型' },
  { type: 'single', icon: 'check-circle', label: '单选题' },
  { type: 'multiple', icon: 'check-circle', label: '多选题' },
  { type: 'judge', icon: 'check', label: '判断题' },
  { type: 'blank', icon: 'file-text', label: '填空题' },
  { type: 'short', icon: 'file-text', label: '简答题' },
];

const TYPE_LABELS: Record<QuestionType | '', string> = {
  '': '全部题型',
  single: '单选题',
  multiple: '多选题',
  judge: '判断题',
  blank: '填空题',
  short: '简答题',
};

type SheetView = 'modes' | 'random' | 'exam';

function ModeSheet({ bankId, onClose, onSelect }: {
  bankId: string;
  onClose: () => void;
  onSelect: (mode: PracticeMode, typeFilter?: QuestionType, options?: PracticeStartOptions) => void;
}) {
  const [selectedType, setSelectedType] = useState<QuestionType | ''>('');
  const [view, setView] = useState<SheetView>('modes');
  const [randomDraftCount, setRandomDraftCount] = useState(1);
  const questions = useLiveQuery(() => getQuestionsByBankId(bankId), [bankId]);
  const records = useLiveQuery(() => getRecordsByBankId(bankId), [bankId]);

  const typeCounts = useMemo(() => {
    if (!questions) return {} as Record<QuestionType, number>;
    const counts: Record<string, number> = {};
    for (const q of questions) {
      counts[q.type] = (counts[q.type] || 0) + 1;
    }
    return counts;
  }, [questions]);

  const scopedQuestions = useMemo(() => {
    if (!questions) return [];
    return selectedType ? questions.filter(q => q.type === selectedType) : questions;
  }, [questions, selectedType]);

  const answeredIds = useMemo(() => {
    const latest = new Map<string, PracticeRecord>();
    for (const record of records ?? []) {
      const prev = latest.get(record.questionId);
      if (
        !prev ||
        record.timestamp > prev.timestamp ||
        (record.timestamp === prev.timestamp && (record.id ?? 0) > (prev.id ?? 0))
      ) {
        latest.set(record.questionId, record);
      }
    }

    const ids = new Set<string>();
    for (const [questionId, record] of latest) {
      if (record.status === 'correct' || record.status === 'wrong') {
        ids.add(questionId);
      }
    }
    return ids;
  }, [records]);

  const totalCount = scopedQuestions.length;
  const answeredCount = scopedQuestions.filter(q => answeredIds.has(q.id)).length;
  const unansweredCount = Math.max(0, totalCount - answeredCount);
  const customRandomCount = Math.min(Math.max(1, Math.floor(randomDraftCount || 1)), Math.max(1, unansweredCount));
  const examOptions = Array.from(new Set(
    [20, 50, 100].filter(n => n < totalCount).concat(totalCount > 0 ? [totalCount] : [])
  ));
  const randomOptions = Array.from(new Set(
    [10, 20, 50, 100].filter(n => n < unansweredCount).concat(unansweredCount > 0 ? [unansweredCount] : [])
  ));
  const typeLabel = TYPE_LABELS[selectedType];

  const filteredModes = selectedType
    ? modes.filter(m => {
        // wrong/favorite 模式始终可用（它们先按记录筛选再按 type 过滤）
        if (m.mode === 'wrong' || m.mode === 'favorite') return true;
        // 考试模式也支持
        return true;
      })
    : modes;

  const handleModeClick = (mode: PracticeMode) => {
    if (mode === 'random' || mode === 'exam') {
      setView(mode);
      return;
    }
    onSelect(mode, selectedType || undefined);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="relative w-[82%] max-w-md h-[85vh] my-auto mr-2 bg-bg-card rounded-2xl shadow-elevated border border-border-subtle flex flex-col overflow-hidden animate-slide-in-right"
        onClick={e => e.stopPropagation()}
      >
        <div className="mx-auto mt-6 h-1 w-10 rounded-full bg-border-default" />
        <div
          className="flex w-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(-${view === 'modes' ? 0 : view === 'random' ? 100 : 200}%)` }}
        >
          <div
            className="max-h-[calc(88dvh-1.5rem)] w-full shrink-0 overflow-y-auto p-6 pt-5 pb-8"
            inert={view !== 'modes'}
            aria-hidden={view !== 'modes'}
          >
            <h3 className="font-display text-xl font-semibold text-text-primary">选择练习</h3>

            <div className="mt-4">
              <p className="text-xs font-medium text-text-muted mb-2">题型</p>
              <div className="flex flex-wrap gap-2">
                {TYPE_OPTIONS.map(opt => {
                  const count = opt.type ? (typeCounts[opt.type] || 0) : (questions?.length ?? 0);
                  if (opt.type && count === 0) return null;
                  return (
                    <button
                      key={opt.type || 'all'}
                      onClick={() => setSelectedType(opt.type)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        selectedType === opt.type
                          ? 'bg-accent text-white'
                          : 'bg-bg-secondary text-text-secondary hover:bg-bg-card'
                      }`}
                    >
                      {opt.label}
                      <span className="ml-1 opacity-60">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs font-medium text-text-muted mb-2">模式</p>
              <div className="space-y-1">
                {filteredModes.map((mode, i) => (
                  <button
                    key={mode.mode}
                    onClick={() => handleModeClick(mode.mode)}
                    className="flex w-full items-center gap-4 rounded-2xl px-4 py-3.5 text-left transition-all hover:bg-copper-glow active:scale-[0.98]"
                    style={{ animationDelay: `${i * 0.04}s` }}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bg-secondary text-copper">
                      <Icon name={mode.icon} size={18} />
                    </div>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-text-primary">{mode.label}</span>
                      <span className="block text-xs text-text-muted">{mode.desc}</span>
                    </span>
                    <Icon name="chevron-right" size={16} className="text-text-muted" />
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={onClose}
              className="mt-4 w-full py-2.5 text-sm font-medium text-text-muted transition-colors hover:text-text-secondary"
            >
              取消
            </button>
          </div>

          <div
            className="max-h-[calc(88dvh-1.5rem)] w-full shrink-0 overflow-y-auto p-6 pt-5 pb-8"
            inert={view !== 'random'}
            aria-hidden={view !== 'random'}
          >
            <SheetBackButton onClick={() => setView('modes')} />

            {/* ── Stats hero ── */}
            <div className="flex items-start gap-3 animate-fade-scale">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-copper/10 text-copper border border-copper/15">
                <Icon name="shuffle" size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-xl font-semibold text-text-primary">随机练习</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{typeLabel}</p>
              </div>
            </div>

            {/* ── Stat pills ── */}
            <div className="mt-4 grid grid-cols-3 gap-2 animate-fade-scale" style={{ animationDelay: '0.06s' }}>
              <StatPill label="总题" value={totalCount} />
              <StatPill label="已练" value={answeredCount} />
              <StatPill label="未做" value={unansweredCount} accent />
            </div>

            {/* ── 完整随机练习 ── */}
            <div className="mt-6 animate-fade-scale" style={{ animationDelay: '0.12s' }}>
              <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-text-muted mb-2.5">模式</p>
              <button
                onClick={() => onSelect('random', selectedType || undefined)}
                disabled={totalCount === 0}
                className="btn-sheen group flex w-full items-center gap-4 rounded-2xl border border-border-subtle bg-bg-card px-4 py-4 text-left shadow-raised transition-all hover:border-copper/25 hover:shadow-elevated active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-copper/10 text-copper transition-transform group-hover:scale-105">
                  <Icon name="list" size={18} />
                </div>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-text-primary">完整随机练习</span>
                  <span className="block text-xs leading-relaxed text-text-muted mt-0.5">保留完整题单和历史记录，可从题目总览查看已做状态</span>
                </span>
                <Icon name="chevron-right" size={16} className="shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>

            {/* ── 随机抽题 ── */}
            <div className="mt-6 animate-fade-scale" style={{ animationDelay: '0.18s' }}>
              <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-text-muted mb-2.5">随机抽题</p>

              {unansweredCount === 0 ? (
                <div className="rounded-2xl bg-bg-secondary px-4 py-4 text-sm text-text-secondary leading-relaxed">
                  这个范围内的题目都已经做过了，可以进入完整随机练习查看记录或从总览回顾。
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {randomOptions.map((n, i) => (
                    <RandomChoiceCard
                      key={n}
                      count={n}
                      isAllUnanswered={n === unansweredCount}
                      delay={0.22 + i * 0.04}
                      onClick={() => onSelect('random', selectedType || undefined, { randomCount: n })}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* ── 自定义题数 ── */}
            {unansweredCount > 0 && (
              <div className="mt-5 animate-fade-scale" style={{ animationDelay: '0.28s' }}>
                <div className="rounded-2xl border border-border-subtle bg-bg-card p-4 shadow-raised">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-copper/10 text-copper">
                      <Icon name="shuffle" size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <label htmlFor="bank-random-count-input" className="block text-sm font-medium text-text-primary">自定义随机题数</label>
                      <span className="block text-xs text-text-muted mt-0.5">最多可抽 {unansweredCount} 题</span>
                    </div>
                  </div>
                  <div className="mt-3.5 flex items-center gap-2.5">
                    <StepperInput
                      value={randomDraftCount}
                      min={1}
                      max={unansweredCount}
                      onChange={setRandomDraftCount}
                    />
                    <button
                      onClick={() => onSelect('random', selectedType || undefined, { randomCount: customRandomCount })}
                      className="btn-sheen flex-1 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.98] active:bg-accent-hover"
                    >
                      开始
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div
            className="max-h-[calc(88dvh-1.5rem)] w-full shrink-0 overflow-y-auto p-6 pt-5 pb-8"
            inert={view !== 'exam'}
            aria-hidden={view !== 'exam'}
          >
            <SheetBackButton onClick={() => setView('modes')} />

            {/* ── Stats hero ── */}
            <div className="flex items-start gap-3 animate-fade-scale">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-copper/10 text-copper border border-copper/15">
                <Icon name="exam" size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-xl font-semibold text-text-primary">模拟考试</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{typeLabel} · 答完后显示成绩</p>
              </div>
            </div>

            {/* ── Stat pills ── */}
            <div className="mt-4 grid grid-cols-2 gap-2 animate-fade-scale" style={{ animationDelay: '0.06s' }}>
              <StatPill label="总题" value={totalCount} />
              <StatPill label="已练" value={answeredCount} />
            </div>

            {/* ── 题量选择 ── */}
            <div className="mt-6 animate-fade-scale" style={{ animationDelay: '0.12s' }}>
              <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-text-muted mb-2.5">题量</p>

              {examOptions.length === 0 ? (
                <div className="rounded-2xl bg-bg-secondary px-4 py-4 text-sm text-text-secondary">
                  题库为空，无法开始考试。
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {examOptions.map((n, i) => (
                    <ExamChoiceCard
                      key={n}
                      count={n}
                      isAll={n === totalCount}
                      delay={0.16 + i * 0.04}
                      onClick={() => onSelect('exam', selectedType || undefined, { examCount: n })}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 rounded-2xl bg-copper-glow border border-copper/15 px-4 py-3.5 animate-fade-scale" style={{ animationDelay: '0.24s' }}>
              <div className="text-sm text-text-secondary flex items-start gap-2 leading-relaxed">
                <Icon name="info" size={16} className="mt-0.5 shrink-0 text-copper" />
                <span>考试模式下，答完所有题后才会显示成绩。答错的题会自动加入错题本。</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SheetBackButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="mb-4 flex items-center gap-1 text-sm text-accent transition-opacity hover:opacity-80 active:scale-[0.97]">
      <Icon name="arrow-left" size={16} /> 返回
    </button>
  );
}

/* ── Stat Pill ── */
function StatPill({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className={`rounded-xl border px-3 py-2.5 text-center ${accent ? 'border-copper/20 bg-copper-glow' : 'border-border-subtle bg-bg-secondary'}`}>
      <div className={`text-xl font-semibold tabular-nums tracking-tight leading-none ${accent ? 'text-copper' : 'text-text-primary'}`}>{value}</div>
      <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.12em] text-text-muted">{label}</div>
    </div>
  );
}

/* ── Random Choice Card ── */
function RandomChoiceCard({
  count,
  isAllUnanswered,
  delay,
  onClick,
}: {
  count: number;
  isAllUnanswered: boolean;
  delay: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group relative flex flex-col items-center justify-center gap-1 rounded-2xl border border-border-subtle bg-bg-card px-3 py-4 shadow-raised transition-all hover:border-copper/25 hover:shadow-elevated active:scale-[0.97] animate-fade-scale"
      style={{ animationDelay: `${delay}s` }}
    >
      {isAllUnanswered && (
        <span className="absolute top-2 right-2 rounded-full bg-copper/10 px-1.5 py-0.5 text-[9px] font-semibold text-copper">全部</span>
      )}
      <div className="flex items-baseline gap-0.5">
        <span className="text-2xl font-semibold tabular-nums tracking-tight text-text-primary leading-none">{count}</span>
      </div>
      <span className="text-[11px] font-medium text-text-muted">
        {isAllUnanswered ? '全部未做题' : '随机抽取'}
      </span>
    </button>
  );
}

/* ── Exam Choice Card ── */
function ExamChoiceCard({
  count,
  isAll,
  delay,
  onClick,
}: {
  count: number;
  isAll: boolean;
  delay: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group relative flex flex-col items-center justify-center gap-1 rounded-2xl border border-border-subtle bg-bg-card px-3 py-4 shadow-raised transition-all hover:border-copper/25 hover:shadow-elevated active:scale-[0.97] animate-fade-scale"
      style={{ animationDelay: `${delay}s` }}
    >
      {isAll && (
        <span className="absolute top-2 right-2 rounded-full bg-copper/10 px-1.5 py-0.5 text-[9px] font-semibold text-copper">全部</span>
      )}
      <div className="flex items-baseline gap-0.5">
        <span className="text-2xl font-semibold tabular-nums tracking-tight text-text-primary leading-none">{count}</span>
        <span className="text-xs font-medium text-text-muted">题</span>
      </div>
      <span className="text-[11px] font-medium text-text-muted">
        {isAll ? '全部题目' : '随机抽取'}
      </span>
    </button>
  );
}

/* ── Stepper Input ── */
function StepperInput({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const clamp = (v: number) => Math.min(Math.max(v, min), max);
  return (
    <div className="flex items-center rounded-xl border border-border-default bg-bg-primary overflow-hidden">
      <button
        type="button"
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        className="flex h-10 w-9 items-center justify-center text-text-muted transition-colors hover:text-copper active:bg-bg-secondary disabled:opacity-30"
        aria-label="减少"
      >
        <Icon name="x" size={14} className="rotate-45" />
      </button>
      <input
        id="bank-random-count-input"
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={event => onChange(Number(event.target.value))}
        className="min-w-0 w-12 bg-transparent text-center text-sm font-semibold tabular-nums text-text-primary outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        className="flex h-10 w-9 items-center justify-center text-text-muted transition-colors hover:text-copper active:bg-bg-secondary disabled:opacity-30"
        aria-label="增加"
      >
        <Icon name="check" size={14} />
      </button>
    </div>
  );
}

/* ── Rename Dialog ── */
function RenameDialog({
  bankName,
  value,
  error,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  bankName: string;
  value: string;
  error: string;
  saving: boolean;
  onChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-5" onClick={onClose}>
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md rounded-3xl border border-border-subtle bg-bg-card p-6 shadow-[0_24px_70px_-40px_rgba(44,24,16,0.5)] animate-modal-in"
        onClick={event => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-xl font-semibold text-text-primary">重命名题库</h3>
            <p className="mt-1 truncate text-xs text-text-muted">{bankName}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-text-muted hover:bg-bg-secondary">
            <Icon name="x" size={18} />
          </button>
        </div>

        <label className="mt-5 block text-xs font-medium text-text-secondary" htmlFor="rename-bank-input">
          新名称
        </label>
        <input
          id="rename-bank-input"
          autoFocus
          value={value}
          onChange={event => onChange(event.target.value)}
          className="mt-2 w-full rounded-xl border border-border-default bg-bg-primary px-4 py-3 text-sm text-text-primary outline-none transition-all placeholder:text-text-muted focus:border-copper focus:ring-4 focus:ring-copper/10"
          placeholder="输入题库名称"
          maxLength={80}
        />
        {error && <div className="mt-2 text-xs text-red-500">{error}</div>}

        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-xl border border-border-subtle bg-bg-card px-4 py-2.5 text-sm font-medium text-text-secondary transition-all active:scale-[0.98] disabled:opacity-50"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 rounded-xl bg-copper px-4 py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.98] hover:bg-accent-hover disabled:opacity-60"
          >
            {saving ? '保存中...' : '保存'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ── Toast ── */
function Toast({ toast }: { toast: ToastState }) {
  if (!toast) return null;
  return (
    <div
      className={`fixed top-4 right-4 z-[60] flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg animate-slide-in-right ${
        toast.type === 'success' ? 'bg-copper' : 'bg-red-500'
      }`}
    >
      <Icon name={toast.type === 'success' ? 'check' : 'x'} size={14} />
      {toast.text}
    </div>
  );
}
