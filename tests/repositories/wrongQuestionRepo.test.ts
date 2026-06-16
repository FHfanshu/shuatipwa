import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db';
import {
  getWrongQuestionEntriesByBankId,
  getWrongQuestionIds,
  markWrongQuestion,
  removeWrongQuestion,
} from '../../src/repositories/wrongQuestionRepo';

beforeEach(async () => {
  await db.wrongQuestions.clear();
});

describe('wrongQuestionRepo', () => {
  it('marks a wrong question permanently', async () => {
    const id = await markWrongQuestion('b1', 'q1', 100);

    expect(id).toBeGreaterThan(0);
    expect(await db.wrongQuestions.get(id)).toEqual(expect.objectContaining({
      bankId: 'b1',
      questionId: 'q1',
      firstWrongAt: 100,
      lastWrongAt: 100,
      wrongCount: 1,
    }));
  });

  it('updates an existing wrong question instead of duplicating it', async () => {
    const firstId = await markWrongQuestion('b1', 'q1', 100, 1);
    const secondId = await markWrongQuestion('b1', 'q1', 200, 2);

    expect(secondId).toBe(firstId);
    expect(await db.wrongQuestions.count()).toBe(1);
    expect(await db.wrongQuestions.get(firstId)).toEqual(expect.objectContaining({
      firstWrongAt: 100,
      lastWrongAt: 200,
      wrongCount: 2,
      lastRecordId: 2,
    }));
  });

  it('returns ids ordered by most recent wrong time', async () => {
    await markWrongQuestion('b1', 'q-old', 100);
    await markWrongQuestion('b1', 'q-new', 200);

    expect(await getWrongQuestionIds('b1')).toEqual(['q-new', 'q-old']);
  });

  it('scopes entries by bank', async () => {
    await markWrongQuestion('b1', 'q1', 100);
    await markWrongQuestion('b2', 'q2', 200);

    const entries = await getWrongQuestionEntriesByBankId('b1');
    expect(entries).toHaveLength(1);
    expect(entries[0].questionId).toBe('q1');
  });

  it('removes a wrong question when requested explicitly', async () => {
    await markWrongQuestion('b1', 'q1', 100);

    await removeWrongQuestion('b1', 'q1');

    expect(await db.wrongQuestions.count()).toBe(0);
  });
});
