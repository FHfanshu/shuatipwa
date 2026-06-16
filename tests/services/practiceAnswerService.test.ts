import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db';
import { savePracticeAnswer } from '../../src/services/practiceAnswerService';

beforeEach(async () => {
  await db.records.clear();
  await db.wrongQuestions.clear();
});

describe('savePracticeAnswer', () => {
  it('adds wrong answers to the permanent wrong book', async () => {
    const recordId = await savePracticeAnswer({
      bankId: 'b1',
      questionId: 'q1',
      userAnswer: ['B'],
      status: 'wrong',
      timestamp: 100,
    });

    expect(await db.records.get(recordId)).toEqual(expect.objectContaining({ status: 'wrong' }));
    expect(await db.wrongQuestions.toArray()).toEqual([
      expect.objectContaining({ bankId: 'b1', questionId: 'q1', lastRecordId: recordId }),
    ]);
  });

  it('does not remove the permanent wrong book entry after a later correct answer', async () => {
    const wrongRecordId = await savePracticeAnswer({
      bankId: 'b1',
      questionId: 'q1',
      userAnswer: ['B'],
      status: 'wrong',
      timestamp: 100,
    });

    await savePracticeAnswer({
      bankId: 'b1',
      questionId: 'q1',
      userAnswer: ['A'],
      status: 'correct',
      timestamp: 200,
    }, wrongRecordId);

    expect(await db.records.get(wrongRecordId)).toEqual(expect.objectContaining({ status: 'correct' }));
    expect(await db.wrongQuestions.toArray()).toEqual([
      expect.objectContaining({ bankId: 'b1', questionId: 'q1', wrongCount: 1 }),
    ]);
  });
});
