import { describe, expect, it } from 'vitest';
import { checkItem, choiceMap, GRACE_SECONDS, isCorrect, isOpen, normalize, secondsLeft } from '../src/lib/exams';
import { recordingType } from '../src/lib/image';

describe('exam timing', () => {
  it('counts down and never goes below zero', () => {
    expect(secondsLeft(1000, 30, 1000)).toBe(1800);
    expect(secondsLeft(1000, 30, 1000 + 1700)).toBe(100);
    expect(secondsLeft(1000, 30, 1000 + 9999)).toBe(0);
  });
  it('accepts answers until the end plus a short grace', () => {
    expect(isOpen(null, 30, 5000)).toBe(false);
    expect(isOpen(1000, 30, 1000 + 1800)).toBe(true);
    expect(isOpen(1000, 30, 1000 + 1800 + GRACE_SECONDS)).toBe(true);
    expect(isOpen(1000, 30, 1000 + 1800 + GRACE_SECONDS + 1)).toBe(false);
  });
});

describe('marking', () => {
  it('ignores case, punctuation and spaces, and accepts alternatives', () => {
    expect(normalize('  Don’t   GO! ')).toBe("don't go");
    expect(isCorrect('B', 'b')).toBe(true);
    expect(isCorrect('colour|color', 'Color.')).toBe(true);
    expect(isCorrect('colour|color', 'cooler')).toBe(false);
    expect(isCorrect('B', '')).toBe(false);
    expect(isCorrect(null, 'B')).toBe(false);
    expect(isCorrect('a||b', '')).toBe(false);
  });
});

describe('questions', () => {
  it('numbers choices from A', () => {
    expect(choiceMap('one\n\n two \nthree')).toEqual({ A: 'one', B: 'two', C: 'three' });
    expect(Object.keys(choiceMap(Array.from({ length: 15 }, (_, i) => `c${i}`).join('\n')))).toHaveLength(10);
  });
  it('checks what the admin typed', () => {
    const base = { type: 'CHOICE', choices: 'x\ny', answer: 'B', speak_seconds: 60, prep_seconds: 0 };
    expect(checkItem(base)).toBeNull();
    expect(checkItem({ ...base, answer: 'C' })).not.toBeNull();
    expect(checkItem({ ...base, choices: 'only one' })).not.toBeNull();
    expect(checkItem({ ...base, type: 'TEXT', answer: '' })).not.toBeNull();
    expect(checkItem({ ...base, type: 'SPEAK', speak_seconds: 2 })).not.toBeNull();
    expect(checkItem({ ...base, type: 'ESSAY', answer: null, choices: null })).toBeNull();
  });
  it('recognises recordings by their first bytes', () => {
    const pad = (a: number[]) => new Uint8Array([...a, ...new Array(20).fill(0)]);
    expect(recordingType(pad([0x1a, 0x45, 0xdf, 0xa3]))?.ext).toBe('webm');
    expect(recordingType(new TextEncoder().encode('....ftypisom........'))?.ext).toBe('m4a');
    expect(recordingType(new TextEncoder().encode('<html>no</html> and more text'))).toBeNull();
  });
});
