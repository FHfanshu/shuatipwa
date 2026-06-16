import type { PracticeRecord } from '../types';
import { upsertRecord } from '../repositories/recordRepo';
import { markWrongQuestion } from '../repositories/wrongQuestionRepo';

export async function savePracticeAnswer(
  record: Omit<PracticeRecord, 'id'>,
  existingId?: number | null
): Promise<number> {
  const recordId = await upsertRecord(record, existingId);
  if (record.status === 'wrong') {
    await markWrongQuestion(record.bankId, record.questionId, record.timestamp, recordId);
  }
  return recordId;
}
