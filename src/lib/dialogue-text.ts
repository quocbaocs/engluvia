// Guesses speakers' voices from their names and builds the vocabulary list of a dialogue
// (ported from the Spring Boot version).

export interface Speaker { name: string; gender: 'female' | 'male' | '' }
export interface Entry { term: string; phonetic: string; meaning: string }
export interface Line { speaker: string; text: string; gender: string }

const MAX_WORDS = 30;

const set = (list: string) => new Set(list.trim().split(/\s+/));

const FEMALE = set(`abigail alice alicia alison amanda amber amelia amy andrea angela angie anita ann anna anne annie april ashley audrey ava barbara beatrice becky bella beth betty brenda bridget brittany carla carmen carol caroline cassie catherine cathy charlotte chelsea chloe christina christine cindy claire clara claudia courtney crystal cynthia daisy dana danielle daphne dawn deborah debbie debra denise diana diane donna dora doris dorothy edith eileen elaine eleanor elena elisa elizabeth ella ellen ellie emily emma erica erin esther eva eve evelyn faith fiona flora florence frances gabriella gemma georgia gina gloria grace hannah harriet hazel heather heidi helen holly hope ida irene iris isabel isabella ivy jackie jacqueline jane janet janice jasmine jean jenna jennifer jenny jessica jill joan joanna jodie josephine joy joyce judith judy julia julie june karen kate katherine kathleen kathryn kathy katie kayla kelly kim kimberly kirsty kristen laura lauren leah lena lesley lily linda lisa liz lois lora lorraine louise lucia lucy luna lydia lynn mabel madeline madison maggie maisie mandy margaret maria marie marilyn marion martha mary maureen megan melanie melissa mia michelle mildred millie miranda molly monica nadia nancy naomi natalie natasha nicole nina nora olivia paige pamela patricia paula pauline peggy penny phoebe poppy rachel rebecca rita roberta rose rosie ruby ruth sabrina sally samantha sandra sara sarah scarlett selena sharon sheila shirley sienna sofia sonia sophia sophie stacey stella stephanie susan susie suzanne sylvia tamara tanya teresa tessa theresa tiffany tina tracey tracy vanessa vera veronica vicky victoria violet virginia vivian wendy whitney yvonne zara zoe hoa lan mai huong trang thao mom mum mommy mummy mother grandma granny grandmother aunt auntie sister daughter wife girlfriend woman girl lady waitress actress queen princess mrs ms miss madam nun she female`);

const MALE = set(`aaron adam adrian alan albert alexander alfred andrew andy anthony antonio archie arnold arthur austin barry ben benjamin bernard bill billy bob bobby brad bradley brandon brian bruce bryan caleb calvin cameron carl carlos charles charlie chris christian christopher colin connor craig curtis damian daniel danny darren dave david dean dennis derek dominic don donald douglas duncan dylan eddie edgar edward edwin eli elijah eric ethan eugene evan felix fernando frank fred freddie frederick gabriel gareth gary gavin geoffrey george gerald gilbert glen gordon graham grant greg gregory guy harold harry harvey hector henry herbert howard hugh hugo ian isaac ivan jack jacob jake james jared jason jasper jay jeff jeffrey jeremy jerry jesse jim jimmy joe joel john johnny jonathan jordi jorge jose joseph joshua juan julian justin karl keith ken kenneth kevin kurt kyle lance larry lawrence lee leo leon leonard lewis liam lionel lloyd logan louis lucas luke malcolm manuel marc marcus mario mark martin marvin mason matt matthew maurice max michael miguel mike mitchell nathan neil nelson nicholas nick nigel noah norman oliver oscar owen patrick paul pedro percy peter philip phillip ralph raymond reginald ricardo richard rick robert robin rodney roger roland ron ronald ross roy rupert russell ryan samuel scott sean sebastian shane shaun simon stanley stephen steve steven stuart ted terence terry theo theodore thomas tim timothy toby todd tom tommy tony travis trevor troy tyler victor vincent walter warren wayne wesley will william willie zachary nam hung tuan minh duc long khoa dad daddy father grandpa grandfather uncle brother son husband boyfriend man boy gentleman waiter actor king prince mr sir he male`);

const HINT = /^(.*?)\s*\((f|m|female|male)\)$/i;

/** Lower case without accents, so that "Hương" is found as "huong". */
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

/** "Alex (f)" fixes the voice; otherwise the name decides. */
export function speaker(label: string | null | undefined): Speaker {
  const name = (label ?? '').trim();
  const hint = HINT.exec(name);
  if (hint) return { name: hint[1], gender: hint[2].toLowerCase().startsWith('f') ? 'female' : 'male' };
  // The first word that is known decides: "Mrs Brown", "Anna Smith", "Old man".
  for (const part of plain(name).split(/[^a-z]+/)) {
    if (FEMALE.has(part)) return { name, gender: 'female' };
    if (MALE.has(part)) return { name, gender: 'male' };
  }
  return { name, gender: '' };
}

/** "Name: sentence" per line; a line without a short name before a colon has no speaker. */
export function parseLines(content: string | null | undefined): Line[] {
  return (content ?? '').split(/\r?\n/).filter((l) => l.trim() !== '').map((l) => {
    const colon = l.indexOf(':');
    if (colon <= 0 || colon > 30) return { speaker: '', text: l.trim(), gender: '' };
    const s = speaker(l.slice(0, colon));
    return { speaker: s.name, text: l.slice(colon + 1).trim(), gender: s.gender };
  });
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole words only, allowing the usual endings: walk, walks, walked, walking; hike, hiking. */
function occurs(term: string, text: string): boolean {
  let forms = escapeRegExp(term) + '(?:s|es|d|ed|ing)?';
  if (term.length > 2 && term.endsWith('e')) forms += '|' + escapeRegExp(term.slice(0, -1)) + 'ing';
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${forms})(?![\\p{L}\\p{N}])`, 'iu').test(text);
}

/**
 * The words listed for the dialogue (one per line: "word", "word = meaning", "word | /phonetics/ | meaning", or two
 * columns pasted from a table). When nothing is listed, the words of the vocabulary bank that occur in the text.
 */
export function vocabulary(listed: string | null | undefined, spokenText: string | null | undefined, bank: Entry[]): Entry[] {
  const byTerm = new Map<string, Entry>();
  for (const e of bank) if (!byTerm.has(e.term.toLowerCase())) byTerm.set(e.term.toLowerCase(), e);
  const result = new Map<string, Entry>();

  for (const line of (listed ?? '').split(/\r?\n/)) {
    if (line.trim() === '' || result.size >= MAX_WORDS) continue;
    let parts: string[];
    if (line.includes('|')) {
      const all = line.split('|');
      parts = all.length > 3 ? [all[0], all[1], all.slice(2).join('|')] : all;
    } else {
      const m = /\t|=| [-–—] |:/.exec(line);
      parts = m ? [line.slice(0, m.index), line.slice(m.index + m[0].length)] : [line];
    }
    const term = parts[0].trim();
    // Skip empty terms and the header row of a pasted table.
    if (term === '' || /^(english|word)$/i.test(term)) continue;
    let phonetic = parts.length === 3 ? parts[1].trim() : '';
    let meaning = parts.length > 1 ? parts[parts.length - 1].trim() : '';
    const known = byTerm.get(term.toLowerCase());
    if (known) {
      if (phonetic === '') phonetic = known.phonetic ?? '';
      if (meaning === '') meaning = known.meaning;
    }
    result.set(term.toLowerCase(), { term, phonetic, meaning });
  }
  if (result.size > 0) return [...result.values()];

  const text = spokenText ?? '';
  for (const e of bank) {
    if (result.size >= MAX_WORDS) break;
    const term = e.term.trim();
    const key = term.toLowerCase();
    if (term.length < 2 || result.has(key)) continue;
    if (occurs(term, text)) result.set(key, { term, phonetic: e.phonetic ?? '', meaning: e.meaning });
  }
  return [...result.values()];
}
