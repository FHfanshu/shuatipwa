/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db';
import { importFromFile, importFullBackup } from '../../src/services/importService';
import type { ExportDataV3 } from '../../src/types';
import optionExplanationsFixture from '../fixtures/import/option-explanations.txt?raw';

beforeEach(async () => {
  await db.banks.clear();
  await db.questions.clear();
  await db.records.clear();
  await db.favorites.clear();
  await db.aiExplanations.clear();
  await db.practiceSessions.clear();
  await db.settings.clear();
  await db.wrongQuestions.clear();
});

describe('importFullBackup', () => {
  it('restores backup data, backfills question hashes, and drops AI credentials', async () => {
    const backup: ExportDataV3 = {
      version: 3,
      exportedAt: 1,
      banks: [{
        id: 'b1',
        name: 'Backup Bank',
        createdAt: 1,
        updatedAt: 1,
        questionCount: 1,
      }],
      questions: {
        b1: [{
          id: 'q1',
          bankId: 'b1',
          type: 'single',
          question: 'Which letter?',
          options: { A: 'A', B: 'B' },
          answer: ['A'],
        }],
      },
      records: [{ bankId: 'b1', questionId: 'q1', userAnswer: ['A'], status: 'correct', timestamp: 1 }],
      favorites: [{ bankId: 'b1', questionId: 'q1', timestamp: 1 }],
      aiExplanations: [{ bankId: 'b1', questionId: 'q1', explanation: 'Because A.', createdAt: 1 }],
      wrongQuestions: [{ bankId: 'b1', questionId: 'q1', firstWrongAt: 1, lastWrongAt: 1, wrongCount: 1 }],
      settings: [
        { key: 'theme', value: 'dark', updatedAt: 1 },
        { key: 'ai_apiKey', value: 'secret', updatedAt: 1 },
        { key: 'ai_endpoint', value: 'https://example.com/v1', updatedAt: 1 },
        { key: 'ai_model', value: 'model', updatedAt: 1 },
      ],
    };

    await importFullBackup(jsonFile('backup.json', backup));

    expect(await db.banks.get('b1')).toEqual(expect.objectContaining({ name: 'Backup Bank' }));
    expect(await db.records.count()).toBe(1);
    expect(await db.favorites.count()).toBe(1);
    expect(await db.aiExplanations.count()).toBe(1);
    expect(await db.wrongQuestions.count()).toBe(1);

    const question = await db.questions.get('q1');
    expect(question?.contentHash).toBeTruthy();
    expect(question?.answerHash).toBeTruthy();
    expect(await db.settings.get('theme')).toEqual(expect.objectContaining({ value: 'dark' }));
    expect(await db.settings.get('ai_apiKey')).toBeUndefined();
    expect(await db.settings.get('ai_endpoint')).toBeUndefined();
    expect(await db.settings.get('ai_model')).toBeUndefined();
  });

  it('rejects unsupported backup versions before replacing local data', async () => {
    await db.banks.add({
      id: 'existing',
      name: 'Existing',
      createdAt: 1,
      updatedAt: 1,
      questionCount: 0,
    });

    await expect(importFullBackup(jsonFile('backup.json', { version: 999 }))).rejects.toThrow('备份版本不支持');

    expect(await db.banks.get('existing')).toEqual(expect.objectContaining({ name: 'Existing' }));
  });
});

describe('importFromFile', () => {
  it('imports text fixture with per-option explanations', async () => {
    const result = await importFromFile(
      new File([optionExplanationsFixture], 'option-explanations.txt', { type: 'text/plain' }),
      'Option Explanations'
    );

    expect(result.count).toBe(1);
    const questions = await db.questions.where('bankId').equals(result.bank.id).toArray();
    expect(questions).toHaveLength(1);
    expect(questions[0].explanation).toContain('离线优先应用');
    expect(questions[0].optionExplanations).toEqual(expect.objectContaining({
      A: '这与离线优先相反，离线优先应尽量减少对服务器的即时依赖。',
      B: '这是正确项，Service Worker 可以拦截请求并返回缓存资源。',
    }));
  });
});

function jsonFile(name: string, data: unknown): File {
  return new File([JSON.stringify(data)], name, { type: 'application/json' });
}
