import { describe, expect, it } from 'vitest';
import { gameLevel, pickCards, pickPuzzles, puzzles, WORD_GAMES } from '../src/lib/games';

describe('games data', () => {
  it('has 10 grammar puzzles for each of the six levels, each with one right option first', () => {
    expect(puzzles).toHaveLength(60);
    for (const level of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) expect(puzzles.filter((p) => p.level === level)).toHaveLength(10);
    for (const p of puzzles) {
      expect(p.options).toHaveLength(3);
      expect(p.right).toBe(p.options[0]);
      expect(p.sentence.split(' ')[p.wrong].replace(/[.,?!]$/, '')).toBe(p.original.split(' ')[0]);
    }
  });
  it('picks different playable words for every game', () => {
    for (const g of WORD_GAMES) {
      const cards = pickCards('ALL', g.words, []);
      expect(new Set(cards.map((c) => c.word)).size).toBe(cards.length);
      expect(new Set(cards.map((c) => c.meaning)).size).toBe(cards.length);
      expect(cards.every((c) => /^[a-z]{3,14}$/.test(c.word))).toBe(true);
    }
  });
  it('puts words of the bank first and skips unplayable ones', () => {
    const bank = [{ word: 'zebra', meaning: 'an animal with stripes', level: 'A1' }, { word: 'two words', meaning: 'x', level: 'A1' }];
    const words = pickCards('A1', 30, bank).map((c) => c.word);
    expect(words).toContain('zebra');
    expect(words).not.toContain('two words');
  });
  it('mixes levels and picks puzzles', () => {
    expect(pickPuzzles('B1', 5)).toHaveLength(5);
    expect(pickPuzzles('ALL', 100)).toHaveLength(60);
  });
  it('accepts only known levels', () => {
    expect(gameLevel(null)).toBe('');
    expect(gameLevel('B2')).toBe('B2');
    expect(gameLevel('ALL')).toBe('ALL');
    expect(gameLevel('Z9')).toBeNull();
    expect(gameLevel('<script>')).toBeNull();
  });
});
