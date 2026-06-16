import { useParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import QuestionCard from '../components/QuestionCard';
import Icon from '../components/Icon';
import { getWrongBookQuestions, type WrongQuestionListItem } from '../services/wrongQuestionService';

export default function WrongPage() {
  const { bankId } = useParams<{ bankId: string }>();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);

  const items = useLiveQuery(async () => {
    if (!bankId) return [];
    return getWrongBookQuestions(bankId, query);
  }, [bankId, query]);

  if (!items) {
    return (
      <div className="flex flex-col h-dvh bg-bg-primary">
        <Header navigate={navigate} count={null} />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3 text-text-muted">
            <div className="h-8 w-8 rounded-full bg-bg-secondary animate-pulse" />
            <div className="h-4 w-24 rounded bg-bg-secondary animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0 && !query) {
    return (
      <div className="flex flex-col h-dvh bg-bg-primary">
        <Header navigate={navigate} count={0} />
        <div className="flex-1 flex flex-col items-center justify-center px-6 animate-reveal-up">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-4">
            <Icon name="check-circle" size={36} className="text-emerald-500" />
          </div>
          <h2 className="text-lg font-semibold text-text-primary">没有错题</h2>
          <p className="text-sm text-text-secondary mt-1.5 text-center">继续保持！所有题目都答对了</p>
        </div>
      </div>
    );
  }

  const safeIndex = Math.min(currentIndex, items.length - 1);
  const current = items[safeIndex];

  if (!current) {
    return (
      <div className="flex flex-col h-dvh bg-bg-primary">
        <Header navigate={navigate} count={items.length} />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3 text-text-muted">
            <div className="h-8 w-8 rounded-full bg-bg-secondary animate-pulse" />
            <div className="h-4 w-24 rounded bg-bg-secondary animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-dvh bg-bg-primary">
      <Header navigate={navigate} count={items.length} />

      {/* Search */}
      <div className="bg-bg-card border-b border-border-subtle px-4 py-2.5">
        <div className="relative">
          <Icon name="search" size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input
            value={query}
            onChange={event => {
              setQuery(event.target.value);
              setCurrentIndex(0);
            }}
            placeholder="搜索错题（题干、选项、答案）"
            className="w-full rounded-xl border border-border-subtle bg-bg-secondary pl-9 pr-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-colors"
            aria-label="搜索错题"
          />
          {query && (
            <button
              onClick={() => { setQuery(''); setCurrentIndex(0); }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-text-muted hover:text-text-secondary active:opacity-70 transition-colors"
              aria-label="清除搜索"
            >
              <Icon name="x" size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Metadata */}
      <div className="bg-bg-card border-b border-border-subtle px-4 py-2 flex items-center gap-3 text-xs text-text-muted shrink-0">
        <span className="flex items-center gap-1">
          <Icon name="x-circle" size={12} className="text-red-400" />
          错误 {current.entry.wrongCount} 次
        </span>
        <span className="text-border-default">·</span>
        <span>{formatTime(current.entry.lastWrongAt)}</span>
      </div>

      {/* Question */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 min-h-0">
        <QuestionCard
          key={current.question.id}
          question={current.question}
          bankId={bankId!}
          index={safeIndex}
          total={items.length}
          allowRedo
        />
      </div>

      {/* Bottom nav */}
      <div className="bg-bg-card border-t border-border-subtle px-4 pt-3 pb-5 flex items-center gap-3 shrink-0 safe-area-bottom">
        <button
          onClick={() => setCurrentIndex(Math.max(0, safeIndex - 1))}
          disabled={safeIndex === 0}
          className="px-4 py-2.5 bg-bg-secondary text-text-secondary rounded-xl text-sm font-medium disabled:opacity-30 active:bg-border-default flex items-center gap-1 transition-colors"
        >
          <Icon name="arrow-left" size={14} /> 上一题
        </button>
        <div className="flex-1 text-center text-sm text-text-secondary">
          {safeIndex + 1} / {items.length}
        </div>
        <button
          onClick={() => setCurrentIndex(Math.min(items.length - 1, safeIndex + 1))}
          disabled={safeIndex >= items.length - 1}
          className="px-4 py-2.5 bg-accent text-white rounded-xl text-sm font-medium disabled:opacity-30 active:bg-accent-hover active:scale-[0.98] transition-all flex items-center gap-1"
        >
          下一题 <Icon name="arrow-right" size={14} />
        </button>
      </div>
    </div>
  );
}

function Header({ navigate, count }: { navigate: ReturnType<typeof useNavigate>; count: number | null }) {
  return (
    <div className="bg-bg-card border-b border-border-subtle px-4 py-3 flex items-center justify-between shrink-0">
      <button onClick={() => navigate(-1)} className="text-accent text-sm flex items-center gap-1 active:opacity-80 transition-opacity">
        <Icon name="arrow-left" size={16} /> 返回
      </button>
      <div className="text-sm font-medium text-text-secondary flex items-center gap-1">
        <Icon name="x-circle" size={16} className="text-red-500" /> 错题本
      </div>
      <div className="text-xs text-text-muted">{count != null ? `${count} 题` : ''}</div>
    </div>
  );
}

function formatTime(ts: number): string {
  const diff = Date.now() - ts;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return new Date(ts).toLocaleDateString('zh-CN');
}
