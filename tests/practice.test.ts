import { describe, expect, it } from 'vitest';
import { decode, parseQuestions, TEMPLATE } from '../src/lib/question-csv';
import { dayNumber, estimateLevel, seeded, shuffled } from '../src/lib/practice';

describe('question CSV', () => {
  it('reads the sample file', () => {
    const r = parseQuestions(TEMPLATE);
    expect(r.errors).toEqual([]);
    expect(r.rows.length).toBe(2);
    expect(r.rows[1].prompt).toBe('The professor focused ___ climate, not weather.');
    expect(r.rows[1].explanation).toBe('"focus on" means concentrate on.');
    expect(r.rows[1].group).toBe('TOEFL');
  });
  it('accepts semicolons, tabs and reports bad lines', () => {
    expect(parseQuestions('q;a;b;c;d;answer\nHi?;x;y;z;w;b;;A2;general\n').rows[0].answer).toBe('B');
    expect(parseQuestions('Hi\tx\ty\tz\tw\tD\n').rows.length).toBe(1);
    const bad = parseQuestions('Q1,a,b,c,d,E\nQ2,a,b,,,C\nQ3,a,b,c,d,A,,Z9\n');
    expect(bad.rows.length).toBe(0);
    expect(bad.errors.length).toBe(3);
    expect(bad.errors[0]).toContain('Line 1');
  });
  it('keeps line breaks inside quotes and reads Excel encoding', () => {
    expect(parseQuestions('"two\nlines",a,b,c,d,A\n').rows[0].prompt).toBe('two\nlines');
    expect(decode(new Uint8Array([0xef, 0xbb, 0xbf, 0x41]))).toBe('A');
    expect(decode(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toBe('café');
  });
});

describe('practice', () => {
  it('estimates the level', () => {
    const lv = ['A1', 'A1', 'A1', 'A2', 'A2', 'A2', 'B1', 'B1', 'B1'];
    expect(estimateLevel(lv, [true, true, true, true, true, false, false, false, true])).toBe('A2');
    expect(estimateLevel(lv, [false, false, true, true, true, true, true, true, true])).toBe('Below A1');
  });
  it('gives the same shuffle for the same seed', () => {
    const list = Array.from({ length: 20 }, (_, i) => i);
    expect(shuffled(list, seeded(5))).toEqual(shuffled(list, seeded(5)));
    expect(shuffled(list, seeded(5))).not.toEqual(shuffled(list, seeded(6)));
    expect(dayNumber(Date.parse('2026-12-07T18:00:00Z') / 1000)).toBe(dayNumber(Date.parse('2026-12-08T00:00:00Z') / 1000));
  });
});
