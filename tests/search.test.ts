import { describe, expect, it } from 'vitest';
import { cleanQuery, likePattern, plain, score, snippet, terms } from '../src/lib/search';
import { image, paypal } from '../src/lib/donate';
import { dayOf, isBot } from '../src/lib/visitors';

describe('search text', () => {
  it('cleans queries and picks terms', () => {
    expect(cleanQuery('  hello    world ')).toBe('hello world');
    expect(terms('a Present  simple present')).toEqual(['present', 'simple']);
    expect(terms('x')).toEqual([]);
  });
  it('scores title matches higher and needs every term', () => {
    const t = terms('present simple');
    expect(score('present simple', t, 'Present Simple', '')).toBe(1000);
    expect(score('present simple', t, 'Present tenses', 'simple rules')).toBe(11);
    expect(score('present simple', t, 'Past', 'present only')).toBe(0);
  });
  it('highlights matches in the snippet', () => {
    const s = snippet('We use the Present simple for habits.', terms('present'));
    expect(s.filter((x) => x.hit).map((x) => x.text)).toEqual(['Present']);
  });
  it('strips tags and escapes LIKE characters', () => {
    expect(plain('<p>Hi&nbsp;<b>there</b> &amp; you</p>').replace(/\s+/g, ' ').trim()).toBe('Hi there & you');
    expect(likePattern('50%_a\\')).toBe('%50\\%\\_a\\\\%');
  });
});

describe('donate and visitors', () => {
  it('only accepts PayPal addresses', () => {
    expect(paypal('paypal.me/engluvia')).toBe('https://paypal.me/engluvia');
    expect(paypal('https://evil.com/paypal.me/x')).toBe('');
    expect(paypal('https://paypal.me@evil.com/x')).toBe('');
    expect(paypal('http://paypal.me/x')).toBe('');
    expect(paypal('')).toBe('');
  });
  it('accepts only local or https pictures', () => {
    expect(image('/uploads/a.png')).toBe('/uploads/a.png');
    expect(image('//evil.com/a.png')).toBe('');
    expect(image('http://x/a.png')).toBe('');
  });
  it('spots bots and uses the Vietnam day', () => {
    expect(isBot('Googlebot/2.1')).toBe(true);
    expect(isBot('Mozilla/5.0 (Windows NT 10.0) Chrome/120')).toBe(false);
    expect(isBot(null)).toBe(true);
    expect(dayOf(Date.parse('2026-12-07T18:00:00Z') / 1000)).toBe('2026-12-08');
  });
});
