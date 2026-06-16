import { read, utils } from 'xlsx';
import mammoth from 'mammoth';
import { v4 as uuidv4 } from 'uuid';
import type { Question, QuestionBank, QuestionType } from '../types';
import { parseTextToQuestions, inferQuestionType } from '../domain/questionParser';
import { attachQuestionHashes } from '../domain/questionFingerprint';
import { createBankWithQuestions, replaceAllData, findBankBySourceFile, updateBankQuestions } from '../repositories/bankRepo';
import { db } from '../db';

// ============ JSON 导入 ============

interface RawQuestion {
  id?: string;
  type?: string;
  question: string;
  options?: Record<string, string> | string[];
  answer: string | string[];
  explanation?: string;
  optionExplanations?: Record<string, string> | string[];
  explanations?: Record<string, string> | string[];
  tags?: string[];
}

const QUESTION_TYPES: QuestionType[] = ['single', 'multiple', 'judge', 'blank', 'short'];

function isQuestionType(type: string | undefined): type is QuestionType {
  return QUESTION_TYPES.includes(type as QuestionType);
}

function normalizeAnswerText(raw: string): string {
  return raw.trim().replace(/^(答案|正确答案|answer|答)\s*[：:]\s*/i, '').replace(/[。.;；]+$/g, '').trim();
}

function parseAnswerText(raw: string, hasOptions: boolean): string[] {
  const cleaned = normalizeAnswerText(raw);
  if (!cleaned) return [];

  if (/^(对|正确|√|T|true|是)$/i.test(cleaned)) return ['true'];
  if (/^(错|不正确|错误|×|F|false|否)$/i.test(cleaned)) return ['false'];

  if (!hasOptions) return [cleaned];

  const compact = cleaned.replace(/[、，,\s]/g, '');
  return compact.split('').filter(c => /[A-Za-z]/.test(c)).map(c => c.toUpperCase());
}

function normalizeExplanationKey(raw: string): string {
  const value = raw.trim().toLowerCase();
  if (/^(正确|对|true|t|√|是)$/.test(value)) return 'true';
  if (/^(错误|错|false|f|×|否)$/.test(value)) return 'false';
  return raw.trim().toUpperCase();
}

function normalizeOptionExplanations(
  raw: Record<string, string> | string[] | undefined
): Record<string, string> | undefined {
  if (!raw) return undefined;

  const entries = Array.isArray(raw)
    ? raw.map((value, index) => [String.fromCharCode(65 + index), value] as const)
    : Object.entries(raw);

  const normalized = Object.fromEntries(
    entries
      .map(([key, value]) => [normalizeExplanationKey(key), String(value).trim()] as const)
      .filter(([, value]) => value)
  );

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function parseOptionExplanationHeader(headerCell: string): string | undefined {
  const cell = headerCell.trim();
  const cnMatch = cell.match(/^(?:选项\s*)?([A-Za-z])\s*(?:项)?\s*(?:解析|解释|说明|分析)$/)
    ?? cell.match(/^(?:解析|解释|说明|分析)\s*(?:选项\s*)?([A-Za-z])$/);
  if (cnMatch) return cnMatch[1].toUpperCase();

  const lower = cell.toLowerCase();
  const enMatch = lower.match(/^(?:option[\s_-]*)?([a-z])[\s_-]*(?:explanation|analysis)$/)
    ?? lower.match(/^(?:explanation|analysis)[\s_-]*(?:option[\s_-]*)?([a-z])$/);
  return enMatch?.[1].toUpperCase();
}

function extractOptionExplanationLine(line: string): { key: string; explanation: string } {
  const leadingKey = line.match(/^(?:选项\s*)?([A-Za-z]|正确|错误|对|错|true|false)\s*(?:项)?\s*(?:解析|解释|说明|分析)\s*[：:]\s*(.*)$/i);
  if (leadingKey) {
    return {
      key: normalizeExplanationKey(leadingKey[1]),
      explanation: leadingKey[2].trim(),
    };
  }

  const trailingKey = line.match(/^(?:解析|解释|说明|分析)\s*(?:选项\s*)?([A-Za-z]|正确|错误|对|错|true|false)\s*[：:]\s*(.*)$/i);
  if (trailingKey) {
    return {
      key: normalizeExplanationKey(trailingKey[1]),
      explanation: trailingKey[2].trim(),
    };
  }

  return { key: '', explanation: '' };
}

function normalizeQuestion(raw: RawQuestion, bankId: string): Question {
  // 规范化 answer 为数组
  let answer: string[];
  if (Array.isArray(raw.answer)) {
    answer = raw.answer.map(a => String(a).trim()).filter(Boolean);
  } else {
    answer = [String(raw.answer).trim()].filter(Boolean);
  }

  // 规范化 options
  let options: Record<string, string> | undefined;
  if (raw.options) {
    if (Array.isArray(raw.options)) {
      // ["A. xxx", "B. yyy"] 或 ["xxx", "yyy"]
      options = {};
      raw.options.forEach((opt, i) => {
        const match = opt.match(/^([A-Za-z])[.、．:：\s]\s*(.*)/);
        if (match) {
          options![match[1].toUpperCase()] = match[2];
        } else {
          options![String.fromCharCode(65 + i)] = opt;
        }
      });
    } else {
      options = Object.fromEntries(
        Object.entries(raw.options).map(([key, value]) => [key.toUpperCase(), value])
      );
    }
  }

  const type = isQuestionType(raw.type)
    ? raw.type
    : inferQuestionType(answer, options, raw.question);
  if (type === 'single' || type === 'multiple') {
    answer = answer.map(a => a.toUpperCase());
  } else if (type === 'judge') {
    answer = parseAnswerText(answer[0] || '', false);
  }

  return {
    id: raw.id || uuidv4(),
    bankId,
    type,
    question: raw.question,
    options,
    answer,
    explanation: raw.explanation,
    optionExplanations: normalizeOptionExplanations(raw.optionExplanations ?? raw.explanations),
    tags: raw.tags || [],
  };
}

// ============ 文本解析（支持老师发的格式） ============

function parseTextQuestions(text: string): RawQuestion[] {
  const questions: RawQuestion[] = [];

  // 尝试按题号分割: "1." "1、" "1)" "第1题" 等
  const blocks = text.split(/\n\s*(?=\d+[.、．)）]\s)/).filter(b => b.trim());

  for (const block of blocks) {
    const lines = block.trim().split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    // 提取题干（第一行去掉题号）
    const firstLine = lines[0].replace(/^\d+[.、．)）]\s*/, '');
    const question = firstLine;

    // 提取选项
    const options: Record<string, string> = {};
    const optionLines: string[] = [];
    const optionExplanations: Record<string, string> = {};
    let answerLine = '';
    let explanationLine = '';
    const otherLines: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const optMatch = line.match(/^([A-Za-z])[.、．:：\s]\s*(.*)/);
      const ansMatch = line.match(/^(答案|正确答案)[：:]\s*(.*)/);
      const expMatch = line.match(/^(解析|解释|分析)[：:]\s*(.*)/);
      const optionExp = extractOptionExplanationLine(line);

      if (optMatch) {
        options[optMatch[1].toUpperCase()] = optMatch[2];
        optionLines.push(line);
      } else if (ansMatch) {
        answerLine = ansMatch[2];
      } else if (optionExp.key && optionExp.explanation) {
        optionExplanations[optionExp.key] = optionExp.explanation;
      } else if (expMatch) {
        explanationLine = expMatch[2];
      } else {
        otherLines.push(line);
      }
    }

    // 解析答案
    let answer: string[] = [];
    if (answerLine) {
      answer = parseAnswerText(answerLine, Object.keys(options).length > 0);
    }

    // 判断题型
    let type: QuestionType = 'single';
    if (answer.length === 1 && (answer[0] === 'true' || answer[0] === 'false')) {
      type = 'judge';
    } else if (answer.length > 1) {
      type = 'multiple';
    } else if (Object.keys(options).length === 0) {
      type = answer.length > 0 ? 'blank' : 'short';
    }

    if (question) {
      const raw: RawQuestion = {
        question,
        answer: answer.length > 0 ? answer : [''],
        explanation: explanationLine || otherLines.join('\n') || undefined,
        type,
      };
      if (Object.keys(options).length > 0) {
        raw.options = options;
      }
      if (Object.keys(optionExplanations).length > 0) {
        raw.optionExplanations = optionExplanations;
      }
      questions.push(raw);
    }
  }

  return questions;
}

// ============ CSV 导入 ============

function parseCSVRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }

  row.push(field);
  if (row.some(cell => cell.trim())) rows.push(row);
  return rows;
}

function parseRows(data: unknown[][]): RawQuestion[] {
  const questions: RawQuestion[] = [];
  const rows = data
    .map(row => row.map(cell => String(cell ?? '').trim()))
    .filter(row => row.some(cell => cell));

  if (rows.length === 0) return [];

  // 检查是否有表头
  const header = rows[0].map(cell => cell.toLowerCase());
  const hasHeader = header.some(cell =>
    cell.includes('question') || cell.includes('题目') || cell.includes('题干') ||
    cell.includes('answer') || cell.includes('答案')
  );
  const startIndex = hasHeader ? 1 : 0;

  const findHeaderIndex = (patterns: RegExp[]) =>
    hasHeader ? header.findIndex(cell => patterns.some(pattern => pattern.test(cell))) : -1;

  const questionIdx = Math.max(0, findHeaderIndex([/question/, /题目/, /题干/]));
  const answerHeaderIdx = findHeaderIndex([/answer/, /答案/]);
  const explanationHeaderIdx = findHeaderIndex([/explanation/, /解析/, /解释/, /分析/]);
  const typeHeaderIdx = findHeaderIndex([/^type$/, /题型/]);

  const optionHeaderMap = new Map<number, string>();
  const optionExplanationHeaderMap = new Map<number, string>();
  if (hasHeader) {
    rows[0].forEach((cell, index) => {
      const normalized = cell.trim();
      const match = normalized.match(/^(?:选项)?([A-Za-z])$/);
      if (match) optionHeaderMap.set(index, match[1].toUpperCase());
      const optionExplanationKey = parseOptionExplanationHeader(normalized);
      if (optionExplanationKey) optionExplanationHeaderMap.set(index, optionExplanationKey);
    });
  }

  for (let i = startIndex; i < rows.length; i++) {
    const cols = rows[i];
    if (cols.length < 2) continue;

    const answerIdx = answerHeaderIdx >= 0 ? answerHeaderIdx : cols.length - 2;
    const explanationIdx = explanationHeaderIdx >= 0 ? explanationHeaderIdx : cols.length - 1;
    const question = cols[questionIdx] || '';
    if (!question) continue;

    const options: Record<string, string> = {};
    const optionExplanations: Record<string, string> = {};

    if (optionHeaderMap.size > 0) {
      for (const [index, key] of optionHeaderMap) {
        if (cols[index]) options[key] = cols[index];
      }
    } else {
      for (let j = 1; j < answerIdx; j++) {
        if (cols[j]) options[String.fromCharCode(64 + j)] = cols[j];
      }
    }

    for (const [index, key] of optionExplanationHeaderMap) {
      if (cols[index]) optionExplanations[key] = cols[index];
    }

    const answerStr = cols[answerIdx] || '';
    const explanation = cols[explanationIdx] || '';
    const answer = parseAnswerText(answerStr, Object.keys(options).length > 0);
    const typeFromHeader = typeHeaderIdx >= 0 ? cols[typeHeaderIdx] : undefined;
    const type = isQuestionType(typeFromHeader)
      ? typeFromHeader
      : inferQuestionType(answer, Object.keys(options).length > 0 ? options : undefined, question);

    questions.push({
      question,
      options: Object.keys(options).length > 0 ? options : undefined,
      answer: answer.length > 0 ? answer : [''],
      explanation: explanation || undefined,
      optionExplanations: Object.keys(optionExplanations).length > 0 ? optionExplanations : undefined,
      type,
    });
  }

  return questions;
}

function parseCSV(text: string): RawQuestion[] {
  return parseRows(parseCSVRows(text));
}

// ============ Excel 导入 ============

function parseExcel(buffer: ArrayBuffer): RawQuestion[] {
  const workbook = read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const data = utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false });

  return parseRows(data);
}

// ============ 主导入函数 ============

export interface ImportResult {
  bank: QuestionBank;
  count: number;
  skipped: number;
  conflicts: number;
  updated?: boolean;
  removed?: number;
}

export async function importFromFile(
  file: File,
  bankName?: string
): Promise<ImportResult> {
  const fileName = file.name;
  const ext = fileName.split('.').pop()?.toLowerCase();

  let rawQuestions: RawQuestion[];

  if (ext === 'json') {
    const text = await file.text();
    const data = JSON.parse(text);

    if (Array.isArray(data)) {
      rawQuestions = data;
    } else if (data.questions && Array.isArray(data.questions)) {
      // { name: "...", questions: [...] }
      rawQuestions = data.questions;
      if (!bankName && data.name) bankName = data.name;
    } else {
      throw new Error('JSON 格式不正确，需要是数组或包含 questions 字段的对象');
    }

    if (!bankName) bankName = fileName.replace(/\.json$/i, '');
  } else if (ext === 'csv') {
    const text = await file.text();
    rawQuestions = parseCSV(text);
    if (!bankName) bankName = fileName.replace(/\.csv$/i, '');
  } else if (ext === 'xlsx' || ext === 'xls') {
    const buffer = await file.arrayBuffer();
    rawQuestions = parseExcel(buffer);
    if (!bankName) bankName = fileName.replace(/\.xlsx?$/i, '');
  } else if (ext === 'docx') {
    const buffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    const parsed = parseTextToQuestions(result.value);
    rawQuestions = parsed.map(q => ({
      question: q.question,
      options: q.options,
      answer: q.answer,
      explanation: q.explanation,
      optionExplanations: q.optionExplanations,
      type: q.type || inferQuestionType(q),
    }));
    if (!bankName) bankName = fileName.replace(/\.docx$/i, '');
  } else if (ext === 'txt' || ext === 'md') {
    const text = await file.text();
    const parsed = parseTextToQuestions(text);
    rawQuestions = parsed.length > 0
      ? parsed.map(q => ({
        question: q.question,
        options: q.options,
        answer: q.answer,
        explanation: q.explanation,
        optionExplanations: q.optionExplanations,
        type: q.type || inferQuestionType(q),
      }))
      : parseTextQuestions(text);
    if (!bankName) bankName = fileName.replace(/\.(txt|md)$/i, '');
  } else {
    throw new Error(`不支持的文件格式: ${ext}。请使用 JSON、CSV、Excel、Word 或文本文件。`);
  }

  // 判断是否支持同源覆盖更新
  const isReimportable = ext === 'docx' || ext === 'txt' || ext === 'md';
  const sourceFileName = isReimportable ? fileName : undefined;
  const sourceFileExt = isReimportable ? ext : undefined;

  // 检查是否已有同源题库
  const existingBank = sourceFileName ? await findBankBySourceFile(sourceFileName) : undefined;

  if (rawQuestions.length === 0) {
    throw new Error('未能从文件中解析出任何题目');
  }

  // 标准化题目（bankId 用已有或新建）
  const bankId = existingBank?.id ?? uuidv4();
  let questions = rawQuestions.map(raw => normalizeQuestion(raw, bankId));

  // 计算 hash
  questions = await attachQuestionHashes(questions);

  // 去重：批次内去重
  const seen = new Map<string, { q: Question; index: number }>();
  let skipped = 0;
  let conflicts = 0;
  const unique: Question[] = [];

  // 同源覆盖更新时不做跨题库去重（否则会跳过已有题导致更新为空）
  const existingContentHashes = new Set<string>();
  if (!existingBank) {
    const all = await db.questions.toArray();
    for (const q of all) {
      if (q.contentHash) existingContentHashes.add(q.contentHash);
    }
  }

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const key = q.contentHash!;

    // 批次内：contentHash + answerHash 都相同 → 跳过
    const batchEntry = seen.get(key);
    if (batchEntry) {
      if (batchEntry.q.answerHash === q.answerHash) {
        skipped++;
        continue;
      }
      // contentHash 相同但 answerHash 不同 → 冲突，仍导入
      conflicts++;
      unique.push(q);
      continue;
    }

    // 跨题库（仅新题库）：contentHash 完全匹配且 answerHash 也匹配 → 跳过
    if (existingContentHashes.has(key)) {
      const existing = await db.questions.where('contentHash').equals(key).first();
      if (existing && existing.answerHash === q.answerHash) {
        skipped++;
        continue;
      }
      conflicts++;
    }

    seen.set(key, { q, index: i });
    unique.push(q);
  }

  if (existingBank) {
    // 同源覆盖更新
    const result = await updateBankQuestions(existingBank.id, unique);
    return {
      bank: existingBank,
      count: unique.length,
      skipped,
      conflicts,
      updated: true,
      removed: result.removed,
    };
  } else {
    // 新建题库
    const now = Date.now();
    const bank: QuestionBank = {
      id: bankId,
      name: bankName || '导入题库',
      createdAt: now,
      updatedAt: now,
      questionCount: unique.length,
      sourceFileName,
      sourceFileExt,
    };
    await createBankWithQuestions(bank, unique);
    return { bank, count: unique.length, skipped, conflicts };
  }
}

// ============ 从 ZIP/JSON 恢复全部数据 ============

export async function importFullBackup(file: File): Promise<void> {
  let jsonText: string;

  if (file.name.endsWith('.zip')) {
    const { unzipSync, strFromU8 } = await import('fflate');
    const buf = await file.arrayBuffer();
    const files = unzipSync(new Uint8Array(buf));
    const backup = files['backup.json'];
    if (!backup) throw new Error('ZIP 中未找到 backup.json');
    jsonText = strFromU8(backup);
  } else {
    jsonText = await file.text();
  }

  const data = JSON.parse(jsonText);
  const version = data.version ?? 1;

  if (version !== 1 && version !== 2 && version !== 3) {
    throw new Error('备份版本不支持');
  }

  const banks: QuestionBank[] = data.banks || [];
  const questions: Question[] = [];
  for (const qs of Object.values(data.questions || {})) {
    questions.push(...(qs as Question[]));
  }
  const records = data.records || [];
  const favorites = data.favorites || [];
  const aiExplanations = data.aiExplanations || [];
  const wrongQuestions = data.wrongQuestions || [];
  const settings = (data.settings || []).filter(
    (s: { key: string }) => !s.key.startsWith('ai_')
  );

  // 对缺 hash 的 questions 补算 contentHash / answerHash
  const missingHash = questions.filter(q => !q.contentHash || !q.answerHash);
  if (missingHash.length > 0) {
    const hashed = await attachQuestionHashes(missingHash);
    const hashMap = new Map(hashed.map(q => [q.id, q]));
    for (let i = 0; i < questions.length; i++) {
      const h = hashMap.get(questions[i].id);
      if (h) questions[i] = h;
    }
  }

  await replaceAllData(banks, questions, records, favorites, aiExplanations, settings, wrongQuestions);
}
