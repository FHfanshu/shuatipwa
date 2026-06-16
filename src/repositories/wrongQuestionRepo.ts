import { db } from '../db';
import type { PermanentWrongQuestion } from '../types';

export async function markWrongQuestion(
  bankId: string,
  questionId: string,
  timestamp = Date.now(),
  lastRecordId?: number
): Promise<number> {
  const existing = await db.wrongQuestions
    .where('[bankId+questionId]')
    .equals([bankId, questionId])
    .first();

  if (existing?.id != null) {
    await db.wrongQuestions.update(existing.id, {
      lastWrongAt: timestamp,
      wrongCount: Math.max(1, existing.wrongCount || 1) + 1,
      lastRecordId,
    });
    return existing.id;
  }

  const id = await db.wrongQuestions.add({
    bankId,
    questionId,
    firstWrongAt: timestamp,
    lastWrongAt: timestamp,
    wrongCount: 1,
    lastRecordId,
  });
  return id as number;
}

export async function getWrongQuestionEntriesByBankId(bankId: string): Promise<PermanentWrongQuestion[]> {
  const entries = await db.wrongQuestions.where('bankId').equals(bankId).toArray();
  return sortWrongQuestionEntries(entries);
}

export async function getWrongQuestionIds(bankId: string): Promise<string[]> {
  const entries = await getWrongQuestionEntriesByBankId(bankId);
  return entries.map(entry => entry.questionId);
}

export async function getAllWrongQuestionEntries(): Promise<PermanentWrongQuestion[]> {
  const entries = await db.wrongQuestions.toArray();
  return sortWrongQuestionEntries(entries);
}

export async function removeWrongQuestion(bankId: string, questionId: string): Promise<void> {
  await db.wrongQuestions.where('[bankId+questionId]').equals([bankId, questionId]).delete();
}

function sortWrongQuestionEntries(entries: PermanentWrongQuestion[]): PermanentWrongQuestion[] {
  return [...entries].sort((a, b) =>
    b.lastWrongAt - a.lastWrongAt || (b.id ?? 0) - (a.id ?? 0)
  );
}
