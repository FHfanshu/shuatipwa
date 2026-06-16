import type { PermanentWrongQuestion, Question } from '../types';
import { getQuestionsByIds } from '../repositories/questionRepo';
import { getWrongQuestionEntriesByBankId } from '../repositories/wrongQuestionRepo';

export interface WrongQuestionListItem {
  question: Question;
  entry: PermanentWrongQuestion;
}

export async function searchWrongQuestions(
  bankId: string,
  query = ''
): Promise<WrongQuestionListItem[]> {
  const entries = await getWrongQuestionEntriesByBankId(bankId);
  if (entries.length === 0) return [];

  const questions = await getQuestionsByIds(entries.map(entry => entry.questionId));
  const questionById = new Map(questions.map(question => [question.id, question]));
  const normalizedQuery = normalizeSearchText(query);

  return entries
    .map(entry => {
      const question = questionById.get(entry.questionId);
      return question && question.bankId === bankId ? { question, entry } : null;
    })
    .filter((item): item is WrongQuestionListItem => Boolean(item))
    .filter(item => !normalizedQuery || matchesQuery(item.question, normalizedQuery));
}

export async function getWrongBookQuestions(bankId: string, query = ''): Promise<WrongQuestionListItem[]> {
  return searchWrongQuestions(bankId, query);
}

function matchesQuery(question: Question, normalizedQuery: string): boolean {
  const searchable = [
    question.question,
    question.answer.join(' '),
    ...(question.tags ?? []),
    ...Object.values(question.options ?? {}),
  ].join(' ');

  return normalizeSearchText(searchable).includes(normalizedQuery);
}

function normalizeSearchText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}
