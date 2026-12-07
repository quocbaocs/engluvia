/**
 * Reads the quiz question CSV. Columns: question, optionA, optionB, optionC, optionD, answer, explanation, level, group.
 * Accepts comma, semicolon or tab (Excel uses the one of the computer's region) and quoted cells holding
 * separators, quotes or line breaks.
 */
export const MAX_ROWS = 5000;
export const TEMPLATE =
  'question,optionA,optionB,optionC,optionD,answer,explanation,level,group\r\n' +
  '"She ___ to school every day.",go,going,goes,gone,C,"Third person singular adds -es.",A1,GENERAL\r\n' +
  '"The professor focused ___ climate, not weather.",in,at,on,of,C,"""focus on"" means concentrate on.",B1,TOEFL\r\n';

export interface QuestionRow {
  line: number; prompt: string; a: string; b: string; c: string; d: string;
  answer: string; explanation: string; level: string; group: string;
}
export interface ParsedQuestions { rows: QuestionRow[]; errors: string[] }

/** UTF-8, or the Windows encoding Excel uses for its plain "CSV" format. */
export function decode(bytes: Uint8Array): string {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return text.startsWith('﻿') ? text.slice(1) : text;
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** The separator that appears most in the first line, outside quotes. */
function separator(text: string): string {
  let commas = 0, semicolons = 0, tabs = 0, quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && ch === '\n') break;
    else if (!quoted && ch === ',') commas++;
    else if (!quoted && ch === ';') semicolons++;
    else if (!quoted && ch === '\t') tabs++;
  }
  if (tabs > commas && tabs > semicolons) return '\t';
  return semicolons > commas ? ';' : ',';
}

export function parseQuestions(text: string): ParsedQuestions {
  const rows: QuestionRow[] = [];
  const errors: string[] = [];
  const sep = separator(text);
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  for (let i = 0; i <= text.length; i++) {
    const end = i === text.length;
    const ch = end ? '\n' : text[i];
    if (quoted && !end) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else { if (ch === '\n') line++; if (ch !== '\r') cell += ch; }
    } else if (ch === '"' && cell.trim() === '') {
      cell = '';
      quoted = true;
    } else if (ch === sep && !end) {
      cells.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      if (quoted) { errors.push(`Line ${start}: a quote is opened but never closed`); break; }
      cells.push(cell.trim());
      cell = '';
      addRow(start, cells, rows, errors);
      cells = [];
      start = ++line;
      if (rows.length > MAX_ROWS) return { rows: [], errors: [`The file has more than ${MAX_ROWS} questions; split it`] };
    } else if (ch !== '\r') {
      cell += ch;
    }
  }
  return { rows, errors };
}

function addRow(line: number, cells: string[], rows: QuestionRow[], errors: string[]) {
  if (cells.every((c) => c === '')) return;
  const first = cells[0].toLowerCase();
  if (rows.length === 0 && errors.length === 0 && (first === 'question' || first === 'prompt')) return;
  const get = (i: number) => cells[i] ?? '';
  const prompt = get(0), a = get(1), b = get(2), c = get(3), d = get(4);
  const answer = get(5).toUpperCase();
  const explanation = get(6);
  const level = get(7).toUpperCase() || 'A1';
  const group = get(8).toUpperCase() || 'GENERAL';

  let problem: string | null = null;
  if (!prompt || !a || !b) problem = 'question, optionA and optionB are required';
  else if (prompt.length > 500 || explanation.length > 500) problem = 'question and explanation: maximum 500 characters';
  else if ([a, b, c, d].some((o) => o.length > 200)) problem = 'options: maximum 200 characters';
  else if (!/^[ABCD]$/.test(answer)) problem = 'answer must be A, B, C or D';
  else if ((answer === 'C' && !c) || (answer === 'D' && !d)) problem = 'the answer points to an empty option';
  else if (!/^[ABC][12]$/.test(level)) problem = 'level must be A1, A2, B1, B2, C1 or C2';
  else if (!/^(GENERAL|IELTS|TOEFL)$/.test(group)) problem = 'group must be GENERAL, IELTS or TOEFL';

  if (problem) errors.push(`Line ${line}: ${problem}`);
  else rows.push({ line, prompt, a, b, c, d, answer, explanation, level, group });
}
