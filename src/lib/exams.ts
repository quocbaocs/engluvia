// Timing and marking rules for mock tests (ported from the Spring Boot version).

/** Allows for network delay when the page submits itself at zero. */
export const GRACE_SECONDS = 30;

export const SKILLS = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'] as const;
export const ITEM_TYPES = ['CHOICE', 'TEXT', 'ESSAY', 'SPEAK'] as const;
export type Skill = (typeof SKILLS)[number];
export type ItemType = (typeof ITEM_TYPES)[number];

export const SKILL_LABEL: Record<Skill, string> = { LISTENING: 'Listening', READING: 'Reading', WRITING: 'Writing', SPEAKING: 'Speaking' };
export const TYPE_LABEL: Record<ItemType, string> = {
  CHOICE: 'Multiple choice', TEXT: 'Short typed answer', ESSAY: 'Writing task', SPEAK: 'Speaking task (recorded)',
};

export const nowSeconds = () => Math.floor(Date.now() / 1000);

export const secondsLeft = (started: number, minutes: number, now: number) => Math.max(0, started + minutes * 60 - now);

/** Whether the server still accepts answers for a section. */
export const isOpen = (started: number | null, minutes: number, now: number) =>
  started !== null && now <= started + minutes * 60 + GRACE_SECONDS;

/** Lower case, no punctuation, single spaces: "Don’t  go!" and "don't go" are the same answer. */
export function normalize(input: string | null | undefined): string {
  return (input ?? '').toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

/** Choice answers match by letter; typed answers may list alternatives separated by "|". */
export function isCorrect(key: string | null, given: string | null): boolean {
  if (!key || !given || given.trim() === '') return false;
  const answer = normalize(given);
  return key.split('|').some((option) => option.trim() !== '' && normalize(option) === answer);
}

/** One choice per line, keyed A, B, C... (at most 10). */
export function choiceMap(choices: string | null): Record<string, string> {
  const map: Record<string, string> = {};
  for (const line of (choices ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 10)) {
    map[String.fromCharCode(65 + Object.keys(map).length)] = line;
  }
  return map;
}

/** Problem with a question that the admin typed, or null when it is fine. */
export function checkItem(item: { type: string; choices: string | null; answer: string | null; speak_seconds: number; prep_seconds: number }): string | null {
  const map = choiceMap(item.choices);
  if (item.type === 'CHOICE' && (Object.keys(map).length < 2 || !item.answer || !(item.answer.trim().toUpperCase() in map))) {
    return 'Multiple choice needs 2 or more lines of choices and an answer letter such as B';
  }
  if (item.type === 'TEXT' && (!item.answer || item.answer.trim() === '')) return 'Enter the accepted answer (separate alternatives with |)';
  if (item.type === 'SPEAK' && (item.speak_seconds < 5 || item.speak_seconds > 300 || item.prep_seconds < 0 || item.prep_seconds > 300)) {
    return 'Speaking time must be 5–300 seconds and preparation 0–300';
  }
  return null;
}
