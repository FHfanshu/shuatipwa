import { useParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import QuestionCard from '../components/QuestionCard';
import Icon from '../components/Icon';
import { PracticeShell, PracticeNavButton, PracticeProgressCenter, PracticeEmptyState, PracticeLoading } from '../components/PracticeShell';
import { getWrongBookQuestions } from '../services/wrongQuestionService';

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
    return <PracticeLoading />;
  }

  if (items.length === 0 && !query) {
    return (
      <PracticeEmptyState
        icon="check-circle"
        title="没有错题"
        subtitle="继续保持！所有题目都答对了"
        iconColor="emerald"
        onBack={() => navigate(-1)}
      />
    );
  }

  const safeIndex = Math.min(currentIndex, Math.max(0, items.length - 1));
  const current = items[safeIndex];
  const progressText = items.length > 0 ? `${safeIndex + 1} / ${items.length}` : '0 / 0';
  const progressRatio = items.length > 0 ? (safeIndex + 1) / items.length : 0;

  if (!current) {
    return (
      <PracticeShell
        modeLabel="错题本"
        modeIcon="x-circle"
        progressText={progressText}
        progressRatio={progressRatio}
        onBack={() => navigate(-1)}
        footer={null}
      >
        <WrongSearchBar query={query} onQueryChange={next => { setQuery(next); setCurrentIndex(0); }} />
        <div className="mt-12 rounded-2xl border border-border-subtle bg-bg-card p-6 text-center text-sm text-text-secondary shadow-raised">
          没有找到匹配的错题
        </div>
      </PracticeShell>
    );
  }

  return (
    <PracticeShell
      modeLabel="错题本"
      modeIcon="x-circle"
      progressText={progressText}
      progressRatio={progressRatio}
      onBack={() => navigate(-1)}
      footer={
        <>
          <PracticeNavButton
            direction="prev"
            disabled={safeIndex === 0}
            onClick={() => setCurrentIndex(Math.max(0, safeIndex - 1))}
          >
            上一题
          </PracticeNavButton>

          <PracticeProgressCenter progressRatio={progressRatio} />

          <PracticeNavButton
            direction="next"
            disabled={safeIndex >= items.length - 1}
            onClick={() => setCurrentIndex(Math.min(items.length - 1, safeIndex + 1))}
            variant="primary"
          >
            下一题
          </PracticeNavButton>
        </>
      }
    >
      <WrongSearchBar query={query} onQueryChange={next => { setQuery(next); setCurrentIndex(0); }} />

      <div className="mb-3 rounded-xl border border-border-subtle bg-bg-card px-3 py-2 text-xs text-text-muted shadow-raised flex items-center gap-3">
        <span>{items.length} 题</span>
        <span className="text-border-default">·</span>
        <span className="flex items-center gap-1">
          <Icon name="x-circle" size={12} className="text-red-400" />
          错误 {current.entry.wrongCount} 次
        </span>
        <span className="text-border-default">·</span>
        <span>{formatTime(current.entry.lastWrongAt)}</span>
      </div>

      <QuestionCard
        key={current.question.id}
        question={current.question}
        bankId={bankId!}
        index={safeIndex}
        total={items.length}
        allowRedo
      />
    </PracticeShell>
  );
}

function WrongSearchBar({ query, onQueryChange }: { query: string; onQueryChange: (query: string) => void }) {
  return (
    <div className="mb-3 rounded-2xl border border-border-subtle bg-bg-card p-2 shadow-raised">
      <div className="relative">
        <Icon name="search" size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
        <input
          value={query}
          onChange={event => onQueryChange(event.target.value)}
          placeholder="搜索错题（题干、选项、答案）"
          className="w-full rounded-xl border border-border-subtle bg-bg-secondary pl-9 pr-8 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-colors"
          aria-label="搜索错题"
        />
        {query && (
          <button
            onClick={() => onQueryChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-text-muted hover:text-text-secondary active:opacity-70 transition-colors"
            aria-label="清除搜索"
          >
            <Icon name="x" size={14} />
          </button>
        )}
      </div>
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
