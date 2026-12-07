import { LEVELS, type Word } from './data';
import type { Env } from './env';

// The lists themselves live in game-lists.ts (copied from the Spring Boot version).
import { PUZZLE_LIST, WORD_LIST } from './game-lists';

export interface WordGame { kind: string; icon: string; title: string; skill: string; rules: string; words: number }

export const WORD_GAMES: WordGame[] = [
  { kind: 'memory', icon: '🃏', title: 'Memory Match', skill: 'Meaning', rules: 'Turn over two cards at a time and match each word with its meaning.', words: 6 },
  { kind: 'scramble', icon: '🔤', title: 'Word Scramble', skill: 'Spelling', rules: 'Read the meaning, then put the letters in the right order. Tap them or type.', words: 10 },
  { kind: 'balloons', icon: '🎈', title: 'Balloon Pop', skill: 'Listening', rules: 'Listen to the word and pop the balloon that shows it. You have three lives.', words: 16 },
  { kind: 'truefalse', icon: '⚡', title: 'True or False', skill: 'Quick thinking', rules: 'Does the meaning fit the word? Answer as many as you can in 60 seconds.', words: 40 },
  { kind: 'rain', icon: '🌧️', title: 'Word Rain', skill: 'Reaction', rules: 'Read the meaning and catch the right word before the rain reaches the ground.', words: 20 },
  { kind: 'crossword', icon: '🔠', title: 'Crossword', skill: 'Vocabulary and spelling', rules: 'Fill the grid using the English clues.', words: 24 },
  { kind: 'detective', icon: '🕵️', title: 'Grammar Detective', skill: 'Grammar', rules: 'Each sentence hides one mistake. Find the wrong word, then fix it.', words: 10 },
];

export interface Card { word: string; meaning: string; level: string }
export interface Puzzle { sentence: string; wrong: number; original: string; right: string; options: string[]; why: string; level: string }

/** Level choice from the address: '' (not chosen yet), 'ALL' or A1-C2; anything else is null. */
export function gameLevel(value: string | null): string | null {
  if (value === null || value === '') return '';
  return value === 'ALL' || (LEVELS as readonly string[]).includes(value) ? value : null;
}

const shuffle = <T,>(items: T[]): T[] => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const builtIn: Card[] = Object.entries(WORD_LIST).flatMap(([level, text]) =>
  text.split('\n').map((line) => {
    const [word, meaning] = line.split('=');
    return { word: word.trim(), meaning: meaning.trim(), level };
  }),
);

const playable = (c: Card) => /^[a-zA-Z]{3,14}$/.test(c.word.trim()) && c.meaning.trim() !== '' && c.meaning.length <= 90;

/** Up to `count` different words of one level ("ALL" mixes them): the vocabulary bank first, then the built-in list. */
export function pickCards(level: string, count: number, bank: Card[]): Card[] {
  const chosen = new Map<string, Card>();
  const meanings = new Set<string>();
  for (const source of [bank, builtIn]) {
    for (const c of shuffle(source)) {
      if (chosen.size >= count) break;
      if (!(level === 'ALL' || level === c.level) || !playable(c)) continue;
      const word = c.word.trim().toLowerCase();
      const meaning = c.meaning.trim().toLowerCase();
      // Two cards with the same meaning could not be told apart.
      if (!chosen.has(word) && !meanings.has(meaning)) {
        meanings.add(meaning);
        chosen.set(word, { word, meaning: c.meaning.trim(), level: c.level });
      }
    }
  }
  return shuffle([...chosen.values()]);
}

export const bankCards = async (env: Env): Promise<Card[]> => {
  const { results } = await env.DB.prepare('SELECT term, meaning, level FROM words WHERE level IS NOT NULL').all<Pick<Word, 'term' | 'meaning' | 'level'>>();
  return results.map((w) => ({ word: w.term, meaning: w.meaning, level: w.level! }));
};

const MARK = /\{([^>}]+)>([^}]+)\}/;

export const puzzles: Puzzle[] = Object.entries(PUZZLE_LIST).flatMap(([level, text]) =>
  text.split('\n').map((line) => {
    const [marked, why] = line.split(' # ');
    const m = MARK.exec(marked);
    if (!m) throw new Error(`No mistake marked: ${line}`);
    const before = marked.slice(0, m.index);
    const options = m[2].split('|');
    return {
      sentence: before + m[1] + marked.slice(m.index + m[0].length),
      wrong: before.split(' ').length - 1,
      original: m[1],
      right: options[0],
      options,
      why: why.trim(),
      level,
    };
  }),
);

export const pickPuzzles = (level: string, count: number): Puzzle[] =>
  shuffle(puzzles.filter((p) => level === 'ALL' || p.level === level)).slice(0, count);

export interface Question {
  id: number; prompt: string; option_a: string; option_b: string; option_c: string; option_d: string;
  answer: string; explanation: string | null; level: string; grp: string;
}

export async function pickQuestions(env: Env, level: string, size: number): Promise<Question[]> {
  const levels = level === 'ALL' ? [...LEVELS] : [level];
  const lists = await Promise.all(
    levels.map(async (l) => (await env.DB.prepare('SELECT * FROM questions WHERE level = ? ORDER BY RANDOM() LIMIT ?').bind(l, size).all<Question>()).results),
  );
  if (level !== 'ALL') return lists[0];
  // Take from each level in turn, then order the game from easy to hard.
  const chosen: Question[] = [];
  for (let i = 0; i < size && chosen.length < size; i++) {
    for (const list of lists) if (i < list.length && chosen.length < size) chosen.push(list[i]);
  }
  return chosen.sort((a, b) => a.level.localeCompare(b.level));
}

/** Ten random general questions of one level for the Quiz page. */
export async function quizQuestions(env: Env, level: string, limit = 10): Promise<Question[]> {
  const { results } = await env.DB.prepare(`SELECT * FROM questions WHERE level = ? AND grp = 'GENERAL' ORDER BY RANDOM() LIMIT ?`)
    .bind(level, limit).all<Question>();
  return results;
}

export async function questionsByIds(env: Env, ids: number[]): Promise<Question[]> {
  if (ids.length === 0) return [];
  const marks = ids.map(() => '?').join(',');
  const { results } = await env.DB.prepare(`SELECT * FROM questions WHERE id IN (${marks})`).bind(...ids).all<Question>();
  return results;
}
