// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QuestionCard from '../../src/components/QuestionCard';
import { db } from '../../src/db';
import type { Question } from '../../src/types';

vi.mock('../../src/services/aiService', () => ({
  loadCachedExplanation: vi.fn(),
  generateExplanation: vi.fn(),
  generateGuidance: vi.fn(),
}));

beforeEach(async () => {
  localStorage.clear();
  await db.records.clear();
  await db.favorites.clear();
  await db.aiExplanations.clear();
  await db.wrongQuestions.clear();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('QuestionCard', () => {
  it('saves a choice answer and reports the result after submit', async () => {
    const onAnswer = vi.fn();
    render(
      <QuestionCard
        question={singleQuestion()}
        bankId="b1"
        index={0}
        total={1}
        onAnswer={onAnswer}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'B. Beta' }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));

    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith('correct'));
    const records = await db.records.toArray();
    expect(records).toHaveLength(1);
    expect(records[0]).toEqual(expect.objectContaining({
      bankId: 'b1',
      questionId: 'q1',
      userAnswer: ['B'],
      status: 'correct',
    }));
    expect(screen.getByText('正确')).toBeInTheDocument();
  });

  it('keeps submitted options clickable for imported option explanations', async () => {
    render(
      <QuestionCard
        question={{
          ...singleQuestion(),
          optionExplanations: {
            A: 'Alpha is not beta.',
            B: 'Beta is the expected answer.',
          },
        }}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'B. Beta' }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));
    await userEvent.click(screen.getByRole('button', { name: 'A. Alpha' }));

    expect(screen.getByTestId('option-explanation-card')).toHaveTextContent('选项 A 解析');
    expect(screen.getByText('Alpha is not beta.')).toBeInTheDocument();
  });

  it('persists wrong choice answers to the permanent wrong book', async () => {
    render(
      <QuestionCard
        question={singleQuestion()}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'A. Alpha' }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));

    await waitFor(async () => {
      await expect(db.wrongQuestions.toArray()).resolves.toEqual([
        expect.objectContaining({ bankId: 'b1', questionId: 'q1', wrongCount: 1 }),
      ]);
    });
  });

  it('does not save self-graded answers until the user grades them', async () => {
    const onAnswer = vi.fn();
    render(
      <QuestionCard
        question={blankQuestion()}
        bankId="b1"
        index={0}
        total={1}
        onAnswer={onAnswer}
      />
    );

    await userEvent.type(screen.getByPlaceholderText('请输入答案...'), '数据库');
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));

    expect(await db.records.count()).toBe(0);
    expect(onAnswer).not.toHaveBeenCalled();
    expect(screen.getByText('参考答案：')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /我答错了/ }));

    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith('wrong'));
    const records = await db.records.toArray();
    expect(records).toHaveLength(1);
    expect(records[0]).toEqual(expect.objectContaining({
      questionId: 'q-blank',
      userAnswer: ['数据库'],
      status: 'wrong',
    }));
  });

  it('updates the existing record when continuing from saved state', async () => {
    const existingId = await db.records.add({
      bankId: 'b1',
      questionId: 'q1',
      userAnswer: ['A'],
      status: 'wrong',
      timestamp: 1,
    });
    const onAnswer = vi.fn();

    render(
      <QuestionCard
        question={singleQuestion()}
        bankId="b1"
        index={0}
        total={1}
        savedState={{
          userAnswer: ['B'],
          blankInput: '',
          submitted: false,
          status: 'unanswered',
          recordId: existingId as number,
        }}
        onAnswer={onAnswer}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));

    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith('correct'));
    const records = await db.records.toArray();
    expect(records).toHaveLength(1);
    expect(records[0]).toEqual(expect.objectContaining({
      id: existingId,
      userAnswer: ['B'],
      status: 'correct',
    }));
  });
});

describe('QuestionCard option explanations', () => {
  function questionWithOptionExplanations(): Question {
    return {
      ...singleQuestion(),
      optionExplanations: {
        A: 'Alpha is not beta.',
        B: 'Beta is the expected answer.',
      },
    };
  }

  async function submitAndClickOption(optionName: string) {
    await userEvent.click(screen.getByRole('button', { name: 'B. Beta' }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));
    await userEvent.click(screen.getByRole('button', { name: optionName }));
  }

  it('shows lightbulb icons on options after submit when optionExplanations exist', async () => {
    render(
      <QuestionCard
        question={questionWithOptionExplanations()}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'B. Beta' }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));

    // Option buttons should remain clickable (not disabled) when optionExplanations exist
    expect(screen.getByRole('button', { name: 'A. Alpha' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'B. Beta' })).toBeEnabled();
  });

  it('does not show option explanation card before submit', async () => {
    render(
      <QuestionCard
        question={questionWithOptionExplanations()}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    // Click option before submit (should select, not show explanation)
    await userEvent.click(screen.getByRole('button', { name: 'A. Alpha' }));

    expect(screen.queryByTestId('option-explanation-card')).not.toBeInTheDocument();
  });

  it('switches explanation when clicking a different option', async () => {
    render(
      <QuestionCard
        question={questionWithOptionExplanations()}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    await submitAndClickOption('A. Alpha');

    expect(screen.getByTestId('option-explanation-card')).toHaveTextContent('选项 A 解析');
    expect(screen.getByText('Alpha is not beta.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'B. Beta' }));

    expect(screen.getByTestId('option-explanation-card')).toHaveTextContent('选项 B 解析');
    expect(screen.getByText('Beta is the expected answer.')).toBeInTheDocument();
  });

  it('close button dismisses the explanation card', async () => {
    render(
      <QuestionCard
        question={questionWithOptionExplanations()}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    await submitAndClickOption('A. Alpha');
    expect(screen.getByTestId('option-explanation-card')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '关闭选项解析' }));

    expect(screen.queryByTestId('option-explanation-card')).not.toBeInTheDocument();
  });

  it('shows fallback text when clicking an option without explanation', async () => {
    const threeOptionQ: Question = {
      id: 'q3',
      bankId: 'b1',
      type: 'single',
      question: 'Pick one',
      options: { A: 'Alpha', B: 'Beta', C: 'Gamma' },
      answer: ['B'],
      optionExplanations: {
        A: 'Alpha has an explanation.',
        B: 'Beta has an explanation.',
        // C has no explanation
      },
    };

    render(
      <QuestionCard
        question={threeOptionQ}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'B. Beta' }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));
    await userEvent.click(screen.getByRole('button', { name: 'C. Gamma' }));

    expect(screen.getByTestId('option-explanation-card')).toHaveTextContent('选项 C 解析');
    expect(screen.getByText('暂无该选项解析。')).toBeInTheDocument();
  });

  it('shows fallback text when optionExplanations is empty object', async () => {
    render(
      <QuestionCard
        question={{ ...singleQuestion(), optionExplanations: {} }}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'B. Beta' }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));
    await userEvent.click(screen.getByRole('button', { name: 'A. Alpha' }));

    expect(screen.getByTestId('option-explanation-card')).toBeInTheDocument();
    expect(screen.getByText('暂无该选项解析。')).toBeInTheDocument();
  });

  it('disables options after submit when showAnswerImmediately is false', async () => {
    render(
      <QuestionCard
        question={singleQuestion()}
        bankId="b1"
        index={0}
        total={1}
        showAnswerImmediately={false}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'B. Beta' }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));

    expect(screen.getByRole('button', { name: 'A. Alpha' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'B. Beta' })).toBeDisabled();
  });

  it('keeps options enabled after submit when optionExplanations exist', async () => {
    render(
      <QuestionCard
        question={questionWithOptionExplanations()}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'B. Beta' }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));

    expect(screen.getByRole('button', { name: 'A. Alpha' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'B. Beta' })).toBeEnabled();
  });

  it('shows fallback text when optionExplanations is empty object', async () => {
    render(
      <QuestionCard
        question={{ ...singleQuestion(), optionExplanations: {} }}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'B. Beta' }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));
    await userEvent.click(screen.getByRole('button', { name: 'A. Alpha' }));

    expect(screen.getByTestId('option-explanation-card')).toBeInTheDocument();
    expect(screen.getByText('暂无该选项解析。')).toBeInTheDocument();
  });

  it('clears active option explanation on redo', async () => {
    render(
      <QuestionCard
        question={questionWithOptionExplanations()}
        bankId="b1"
        index={0}
        total={1}
        allowRedo
      />
    );

    await submitAndClickOption('A. Alpha');
    expect(screen.getByTestId('option-explanation-card')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /再做一次/ }));

    expect(screen.queryByTestId('option-explanation-card')).not.toBeInTheDocument();
  });

  it('shows judge question option explanations', async () => {
    const judgeQ: Question = {
      id: 'q-judge',
      bankId: 'b1',
      type: 'judge',
      question: 'PWA 可以离线工作',
      answer: ['true'],
      optionExplanations: {
        true: 'PWA 通过 Service Worker 实现离线缓存。',
        false: '这不是正确的，PWA 可以离线工作。',
      },
    };

    render(
      <QuestionCard
        question={judgeQ}
        bankId="b1"
        index={0}
        total={1}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /正确/ }));
    await userEvent.click(screen.getByRole('button', { name: '提交答案' }));
    await userEvent.click(screen.getByRole('button', { name: /错误/ }));

    expect(screen.getByTestId('option-explanation-card')).toHaveTextContent('选项 false 解析');
    expect(screen.getByText('这不是正确的，PWA 可以离线工作。')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /正确/ }));

    expect(screen.getByTestId('option-explanation-card')).toHaveTextContent('选项 true 解析');
    expect(screen.getByText('PWA 通过 Service Worker 实现离线缓存。')).toBeInTheDocument();
  });
});

function singleQuestion(): Question {
  return {
    id: 'q1',
    bankId: 'b1',
    type: 'single',
    question: 'Pick beta',
    options: { A: 'Alpha', B: 'Beta' },
    answer: ['B'],
  };
}

function blankQuestion(): Question {
  return {
    id: 'q-blank',
    bankId: 'b1',
    type: 'blank',
    question: '数据库英文缩写是什么？',
    answer: ['DB'],
  };
}
