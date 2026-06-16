import Dexie, { type EntityTable } from 'dexie';
import type { QuestionBank, Question, PracticeRecord, Favorite, AIExplanation, PracticeSessionRecord, AppSetting, PermanentWrongQuestion } from '../types';
import { attachQuestionHashes } from '../domain/questionFingerprint';

const db = new Dexie('ShuaTiDB') as Dexie & {
  banks: EntityTable<QuestionBank, 'id'>;
  questions: EntityTable<Question, 'id'>;
  records: EntityTable<PracticeRecord, 'id'>;
  favorites: EntityTable<Favorite, 'id'>;
  aiExplanations: EntityTable<AIExplanation, 'id'>;
  practiceSessions: EntityTable<PracticeSessionRecord, 'id'>;
  settings: EntityTable<AppSetting, 'key'>;
  wrongQuestions: EntityTable<PermanentWrongQuestion, 'id'>;
};

db.version(1).stores({
  banks: 'id, name, createdAt, updatedAt',
  questions: 'id, bankId, type',
  records: '++id, bankId, questionId, status, timestamp, [bankId+questionId]',
  favorites: '++id, bankId, questionId, timestamp, [bankId+questionId]',
});

db.version(2).stores({
  aiExplanations: '++id, questionId, createdAt',
}).upgrade(async tx => {
  void tx;
});

db.version(3).stores({
  questions: 'id, bankId, type, contentHash, [bankId+contentHash]',
}).upgrade(async tx => {
  // Backfill contentHash/answerHash for existing questions
  const table = tx.table('questions');
  const questions = await table.toArray();
  const missing = questions.filter(q => !q.contentHash || !q.answerHash);
  if (missing.length === 0) return;
  const withHashes = await Dexie.waitFor(attachQuestionHashes(missing));
  await table.bulkPut(withHashes);
});

db.version(4).stores({
  aiExplanations: '++id, bankId, questionId, createdAt, [bankId+questionId]',
  practiceSessions: 'id, bankId, mode, updatedAt',
  settings: 'key, updatedAt',
}).upgrade(async tx => {
  // Backfill bankId for existing aiExplanations from questions table
  const expTable = tx.table('aiExplanations');
  const qTable = tx.table('questions');
  const explanations = await expTable.toArray();
  const missing = explanations.filter(e => !e.bankId);
  if (missing.length === 0) return;
  const questions = await qTable.toArray();
  const qMap = new Map<string, string>(questions.map(q => [q.id, q.bankId]));
  const updated = missing.map(e => ({ ...e, bankId: qMap.get(e.questionId) ?? '' }));
  await expTable.bulkPut(updated);
});

db.version(5).stores({
  banks: 'id, name, createdAt, updatedAt, sourceFileName',
}).upgrade(async tx => {
  void tx;
});

db.version(6).stores({
  wrongQuestions: '++id, bankId, questionId, firstWrongAt, lastWrongAt, [bankId+questionId]',
}).upgrade(async tx => {
  const records = await tx.table('records').toArray();
  const latest = new Map<string, PracticeRecord>();
  const wrongCounts = new Map<string, number>();

  for (const record of records) {
    if (!record?.bankId || !record.questionId) continue;
    const key = `${record.bankId}\u0000${record.questionId}`;
    if (record.status === 'wrong') {
      wrongCounts.set(key, (wrongCounts.get(key) ?? 0) + 1);
    }
    if (record.status !== 'correct' && record.status !== 'wrong') continue;
    const existing = latest.get(key);
    if (
      !existing ||
      record.timestamp > existing.timestamp ||
      (record.timestamp === existing.timestamp && (record.id ?? 0) > (existing.id ?? 0))
    ) {
      latest.set(key, record);
    }
  }

  const backfilled = [...latest.values()]
    .filter(record => record.status === 'wrong')
    .map(record => ({
      bankId: record.bankId,
      questionId: record.questionId,
      firstWrongAt: record.timestamp,
      lastWrongAt: record.timestamp,
      wrongCount: wrongCounts.get(`${record.bankId}\u0000${record.questionId}`) ?? 1,
      lastRecordId: record.id,
    }));

  if (backfilled.length > 0) {
    await tx.table('wrongQuestions').bulkAdd(backfilled);
  }
});

export { db };
