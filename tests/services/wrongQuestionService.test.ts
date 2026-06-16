import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db';
import { searchWrongQuestions } from '../../src/services/wrongQuestionService';
import type { Question } from '../../src/types';

beforeEach(async () => {
  await db.questions.clear();
  await db.wrongQuestions.clear();
});

describe('searchWrongQuestions', () => {
  it('returns permanent wrong questions ordered by latest wrong time', async () => {
    await db.questions.bulkAdd([
      question('q-old', 'b1', 'Alpha concept'),
      question('q-new', 'b1', 'Beta concept'),
    ]);
    await db.wrongQuestions.bulkAdd([
      wrongQuestion('b1', 'q-old', 100),
      wrongQuestion('b1', 'q-new', 200),
    ]);

    const result = await searchWrongQuestions('b1');

    expect(result.map(item => item.question.id)).toEqual(['q-new', 'q-old']);
    expect(result[0].entry.lastWrongAt).toBe(200);
  });

  it('filters by question text, option text, answer, and tags', async () => {
    await db.questions.bulkAdd([
      question('q1', 'b1', 'React state', { options: { A: 'useState', B: 'props' }, answer: ['A'], tags: ['hooks'] }),
      question('q2', 'b1', 'IndexedDB storage', { options: { A: 'cache', B: 'database' }, answer: ['B'], tags: ['pwa'] }),
    ]);
    await db.wrongQuestions.bulkAdd([
      wrongQuestion('b1', 'q1', 100),
      wrongQuestion('b1', 'q2', 200),
    ]);

    await expect(searchWrongQuestions('b1', 'hooks')).resolves.toHaveLength(1);
    await expect(searchWrongQuestions('b1', 'database')).resolves.toHaveLength(1);
    await expect(searchWrongQuestions('b1', 'B')).resolves.toHaveLength(1);
    await expect(searchWrongQuestions('b1', 'missing')).resolves.toEqual([]);
  });

  it('ignores missing or cross-bank question records', async () => {
    await db.questions.bulkAdd([
      question('q1', 'b1', 'Bank one'),
      question('q2', 'b2', 'Bank two'),
    ]);
    await db.wrongQuestions.bulkAdd([
      wrongQuestion('b1', 'q1', 100),
      wrongQuestion('b1', 'missing', 200),
      wrongQuestion('b1', 'q2', 300),
    ]);

    const result = await searchWrongQuestions('b1');

    expect(result.map(item => item.question.id)).toEqual(['q1']);
  });
});

function question(id: string, bankId: string, text: string, overrides: Partial<Question> = {}): Question {
  return {
    id,
    bankId,
    type: 'single',
    question: text,
    options: { A: 'Alpha', B: 'Beta' },
    answer: ['A'],
    ...overrides,
  };
}

function wrongQuestion(bankId: string, questionId: string, lastWrongAt: number) {
  return {
    bankId,
    questionId,
    firstWrongAt: lastWrongAt,
    lastWrongAt,
    wrongCount: 1,
  };
}
