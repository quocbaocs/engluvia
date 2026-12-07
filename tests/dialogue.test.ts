import { describe, expect, it } from 'vitest';
import { parseLines, speaker, vocabulary } from '../src/lib/dialogue-text';

describe('dialogue text', () => {
  it('tells the voice from the name or the hint', () => {
    expect(speaker('Anna').gender).toBe('female');
    expect(speaker('David').gender).toBe('male');
    expect(speaker('Alex (f)').gender).toBe('female');
    expect(speaker('Alex (f)').name).toBe('Alex');
    expect(speaker('Alex').gender).toBe('');
    expect(speaker('Mrs Brown').gender).toBe('female');
    expect(speaker('Hương').gender).toBe('female');
  });
  it('reads lines with and without speakers', () => {
    const lines = parseLines('Anna: Hello there.\n\nDavid: Hi: how are you?\nJust narration without a colon until a very very long part of the text: x');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toEqual({ speaker: 'Anna', text: 'Hello there.', gender: 'female' });
    expect(lines[1].text).toBe('Hi: how are you?');
    expect(lines[2].speaker).toBe('');
  });
  it('uses the list and the word bank', () => {
    const bank = [{ term: 'go', phonetic: '/ɡəʊ/', meaning: 'to move' }];
    const words = vocabulary('lake = water', 'We are going to the lake.', bank);
    expect(words).toHaveLength(1);
    expect(words[0].meaning).toBe('water');
    expect(vocabulary('', 'We are going.', bank)[0].term).toBe('go');
    expect(vocabulary('', 'We are gone.', bank)).toHaveLength(0);
    const pasted = vocabulary('Word\tMeaning\nHello\ta greeting', '', bank);
    expect(pasted).toHaveLength(1);
    expect(pasted[0].meaning).toBe('a greeting');
    expect(vocabulary('lake | /leɪk/ | a large area of water | with land', '', [])[0].meaning).toBe('a large area of water | with land');
  });
  it('fills a known word from the bank', () => {
    const bank = [{ term: 'hill', phonetic: '/hɪl/', meaning: 'a high area of land' }];
    const [hill] = vocabulary('hill', '', bank);
    expect(hill).toEqual({ term: 'hill', phonetic: '/hɪl/', meaning: 'a high area of land' });
  });
});
