// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WrongPage from '../../src/pages/WrongPage';
import { db } from '../../src/db';
import type { Question } from '../../src/types';

beforeEach(async () => {
  localStorage.clear();
  await db.questions.clear();
  await db.records.clear();
  await db.favorites.clear();
  await db.aiExplanations.clear();
  await db.wrongQuestions.clear();
});

afterEach(() => {
  cleanup();
});

describe('WrongPage', () => {
  it('lists permanent wrong questions even after the latest record is correct', async () => {
    await db.questions.add(question('q1', 'b1', 'Persistent wrong question'));
    await db.records.bulkAdd([
      { bankId: 'b1', questionId: 'q1', userAnswer: ['B'], status: 'wrong', timestamp: 100 },
      { bankId: 'b1', questionId: 'q1', userAnswer: ['A'], status: 'correct', timestamp: 200 },
    ]);
    await db.wrongQuestions.add(wrongQuestion('b1', 'q1'));

    renderWrongPage();

    expect(await screen.findByText('Persistent wrong question')).toBeInTheDocument();
    expect(screen.getByText('1 题')).toBeInTheDocument();
  });

  it('filters permanent wrong questions from the search placeholder', async () => {
    await db.questions.bulkAdd([
      question('q1', 'b1', 'React hooks question', { tags: ['frontend'] }),
      question('q2', 'b1', 'IndexedDB question', { options: { A: 'cache', B: 'database' } }),
    ]);
    await db.wrongQuestions.bulkAdd([
      wrongQuestion('b1', 'q1', 100),
      wrongQuestion('b1', 'q2', 200),
    ]);

    renderWrongPage();

    expect(await screen.findByText('IndexedDB question')).toBeInTheDocument();
    expect(screen.getByText('2 题')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('搜索错题'), 'hooks');

    expect(await screen.findByText('React hooks question')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('IndexedDB question')).not.toBeInTheDocument());
    expect(screen.getByText('1 题')).toBeInTheDocument();
  });
});

function renderWrongPage() {
  return render(
    <MemoryRouter initialEntries={['/wrong/b1']}>
      <Routes>
        <Route path="/wrong/:bankId" element={<WrongPage />} />
      </Routes>
    </MemoryRouter>
  );
}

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

function wrongQuestion(bankId: string, questionId: string, lastWrongAt = 100) {
  return {
    bankId,
    questionId,
    firstWrongAt: lastWrongAt,
    lastWrongAt,
    wrongCount: 1,
  };
}
