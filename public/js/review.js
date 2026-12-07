// Spaced repetition kept in this browser (localStorage). The longer you remember a word, the later it returns.
(() => {
  const KEY = 'engluvia-review';
  const DAYS = [1, 3, 7, 14, 30, 60, 120];
  const MAX_CARDS = 2000;

  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => iso(new Date());
  const later = (day, n) => {
    const [y, m, d] = day.split('-').map(Number);
    return iso(new Date(y, m - 1, d + n));
  };
  const text = v => (typeof v === 'string' ? v : '').slice(0, 500);

  /** Days to wait after a grade; 0 means the word comes back today. */
  function days(box, grade) {
    const at = Math.max(0, Math.min(box, DAYS.length - 1));
    return grade === 'FORGOT' ? 0 : grade === 'HARD' ? DAYS[Math.max(at - 1, 0)] : DAYS[at];
  }
  function next(box, grade, day) {
    const newBox = grade === 'FORGOT' ? 0 : grade === 'HARD' ? box : Math.min(box + 1, DAYS.length);
    return { box: newBox, due: later(day, days(box, grade)) };
  }

  // Storage can fail (private windows, blocked data); the page then works for this visit only.
  let memory = [];
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || '[]');
      memory = Array.isArray(data) ? data.filter(c => c && Number.isInteger(c.id) && typeof c.term === 'string'
        && /^\d{4}-\d{2}-\d{2}$/.test(c.due || '')).slice(0, MAX_CARDS) : [];
    } catch (e) { /* keep what is in memory */ }
    return memory;
  }
  function save(cards) {
    memory = cards;
    try { localStorage.setItem(KEY, JSON.stringify(cards)); } catch (e) { /* ignore */ }
  }
  const fresh = w => ({
    id: Number(w.id), term: text(w.term), phonetic: text(w.phonetic), pos: text(w.pos), meaning: text(w.meaning),
    example: text(w.example), level: text(w.level), box: 0, reviews: 0, due: later(today(), 1)
  });
  const due = cards => cards.filter(c => c.due <= today()).sort((a, b) => a.due.localeCompare(b.due) || a.id - b.id);

  // ----- Vocabulary page: add or remove single words
  const buttons = [...document.querySelectorAll('[data-review-add]')];
  if (buttons.length) {
    const label = (b, has) => { b.textContent = has ? '✓ In review (remove)' : 'Add to review'; };
    const refresh = () => {
      const ids = new Set(load().map(c => c.id));
      buttons.forEach(b => label(b, ids.has(Number(b.dataset.id))));
      const counter = document.getElementById('review-count');
      if (counter) counter.textContent = ids.size ? '(' + due(memory).length + ' due)' : '';
    };
    buttons.forEach(b => b.addEventListener('click', () => {
      const id = Number(b.dataset.id), cards = load();
      if (cards.some(c => c.id === id)) save(cards.filter(c => c.id !== id));
      else if (cards.length < MAX_CARDS) save([...cards, fresh(b.dataset)]);
      refresh();
    }));
    refresh();
  }

  // ----- Review page
  const card = document.getElementById('card');
  if (!card) return;
  const $ = id => document.getElementById(id);
  let current = null;

  function show() {
    const cards = load(), ready = due(cards);
    $('counts').textContent = 'Due today: ' + ready.length + ' · In your list: ' + cards.length;
    current = ready[0] || null;
    card.hidden = !current;
    $('empty').hidden = !!current;
    if (!current) {
      $('empty-title').textContent = cards.length ? 'All done for today 🎉' : 'Your review list is empty';
      const upcoming = cards.map(c => c.due).sort()[0];
      $('next-due').textContent = upcoming ? 'Next review: ' + upcoming : '';
      return;
    }
    $('level').textContent = current.level;
    $('term').textContent = current.term;
    $('phonetic').textContent = current.phonetic;
    $('say').dataset.speak = current.term;
    $('meaning').textContent = current.meaning;
    $('pos').textContent = current.pos;
    $('example').textContent = current.example;
    const label = (grade, name) => {
      const n = days(current.box, grade);
      return name + ' · ' + n + (n === 1 ? ' day' : ' days');
    };
    $('hard').textContent = label('HARD', 'Hard');
    $('good').textContent = label('GOOD', 'Good');
    $('answer').hidden = true;
    $('show').hidden = false;
  }

  $('show').addEventListener('click', () => { $('answer').hidden = false; $('show').hidden = true; });
  card.querySelectorAll('[data-grade]').forEach(b => b.addEventListener('click', () => {
    if (!current) return;
    const result = next(current.box, b.dataset.grade, today());
    const id = current.id;
    save(load().map(c => c.id === id ? { ...c, ...result, reviews: (c.reviews || 0) + 1 } : c));
    show();
  }));

  $('add-button').addEventListener('click', async () => {
    const note = $('add-note'), cards = load();
    if (cards.length >= MAX_CARDS) { note.textContent = 'Your list is full.'; return; }
    $('add-button').disabled = true;
    try {
      const query = new URLSearchParams({ level: $('add-level').value, exclude: cards.map(c => c.id).join(',') });
      const response = await fetch('review/words?' + query, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('failed');
      const words = (await response.json()).filter(w => w && Number.isInteger(w.id));
      save([...load(), ...words.map(fresh)].slice(0, MAX_CARDS));
      note.textContent = words.length ? 'Added ' + words.length + ' words. They come back tomorrow.'
        : 'There are no more new words at this level.';
    } catch (e) {
      note.textContent = 'Could not load words. Try again.';
    }
    $('add-button').disabled = false;
    show();
  });
  show();
})();
