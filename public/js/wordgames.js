// Memory Match, Word Scramble and Balloon Pop. Words are written into the page by the server.
(() => {
  const root = document.getElementById('wordgame');
  if (!root) return;
  const stage = document.getElementById('stage');
  const hud = document.getElementById('hud');
  const puzzles = [...document.querySelectorAll('#puzzles li')].map(li => ({ ...li.dataset }));
  const cards = [...document.querySelectorAll('#cards li')].map(li => ({ word: li.dataset.word, meaning: li.dataset.meaning }));
  const kind = root.dataset.kind;
  const started = Date.now();
  const seconds = () => Math.round((Date.now() - started) / 1000);

  // Text is always set with textContent, so words from the database cannot inject markup.
  function make(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function button(text, cls, onClick) {
    const b = make('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function stats(...parts) {
    hud.replaceChildren(...parts.map(p => make('span', '', p)));
  }
  function say(text) {
    if (!('speechSynthesis' in window)) return false;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.85;
    speechSynthesis.speak(u);
    return true;
  }

  /** The best score of this browser; higher is better. */
  function best(score) {
    const key = 'best-' + kind + '-' + root.dataset.level;
    try {
      const old = Number(localStorage.getItem(key)) || 0;
      if (score > old) localStorage.setItem(key, score);
      return Math.max(old, score);
    } catch (e) {
      return score;
    }
  }

  function finish(title, summary, score, learned) {
    const list = make('ul');
    learned.forEach(c => {
      const li = make('li');
      li.append(button('🔊', 'link', () => say(c.word)), ' ', make('strong', '', c.word), ' — ' + c.meaning);
      list.append(li);
    });
    stage.replaceChildren(make('h2', 'clue', title), make('p', 'clue', summary),
      make('p', 'clue', '🏆 Best score: ' + best(score)),
      button('Play again', '', () => location.reload()),
      make('h3', '', 'Review'), list);
  }

  function memory() {
    const pairs = cards.slice(0, 6);
    const grid = make('div', 'memory');
    let first = null, locked = false, moves = 0, found = 0;
    const show = () => stats('🔁 Moves: ' + moves, '✅ Pairs: ' + found + ' / ' + pairs.length);
    const turn = (tile, open) => {
      tile.classList.toggle('open', open);
      tile.textContent = open ? tile.dataset.face : '?';
      tile.setAttribute('aria-label', open ? tile.dataset.face : 'Hidden card');
    };
    const tiles = shuffle(pairs.flatMap((c, i) => [
      { pair: i, face: c.word, side: 'word-side' }, { pair: i, face: c.meaning, side: 'meaning-side' }]));
    tiles.forEach(t => {
      const tile = button('?', 'tile ' + t.side, () => {
        if (locked || tile === first || tile.classList.contains('matched')) return;
        turn(tile, true);
        if (t.side === 'word-side') say(t.face);
        if (!first) { first = tile; return; }
        moves++;
        const other = first;
        first = null;
        // Two different sides of the same pair; two words or two meanings never match.
        if (other.dataset.pair === tile.dataset.pair) {
          [other, tile].forEach(x => x.classList.add('matched'));
          found++;
          show();
          if (found === pairs.length) {
            setTimeout(() => finish('Well done! 🎉', moves + ' moves in ' + seconds() + ' seconds',
              Math.max(1, 100 - (moves - pairs.length) * 5), pairs), 600);
          }
          return;
        }
        show();
        locked = true;
        setTimeout(() => { turn(other, false); turn(tile, false); locked = false; }, 1200);
      });
      tile.dataset.face = t.face;
      tile.dataset.pair = t.pair;
      tile.setAttribute('aria-label', 'Hidden card');
      grid.append(tile);
    });
    stage.replaceChildren(grid);
    show();
  }

  function scramble() {
    const round = cards.slice(0, 10);
    let index = 0, score = 0, typed = [], hinted = false, done = false, letters = [], slots, solved = 0;
    const show = () => stats('📝 Word ' + (index + 1) + ' / ' + round.length, '⭐ Score: ' + score);

    function draw() {
      [...slots.children].forEach((s, i) => { s.textContent = typed[i] ? typed[i].textContent : ''; });
    }
    function clear() {
      typed.forEach(b => { b.disabled = false; });
      typed = [];
      slots.classList.remove('bad');
      draw();
    }
    function press(b) {
      if (done || b.disabled || typed.length >= letters.length) return;
      if (slots.classList.contains('bad')) return;
      b.disabled = true;
      typed.push(b);
      draw();
      if (typed.length < letters.length) return;
      if (typed.map(x => x.textContent).join('') === round[index].word) {
        done = true;
        solved++;
        score += hinted ? 5 : 10;
        show();
        slots.classList.add('good');
        say(round[index].word);
        setTimeout(next, 900);
      } else {
        slots.classList.add('bad');
        setTimeout(clear, 700);
      }
    }
    function next() {
      index++;
      if (index >= round.length) {
        return finish('Finished! 🎉', 'You spelled ' + solved + ' of ' + round.length + ' words in ' + seconds() + ' seconds',
          score, round);
      }
      word();
    }
    function word() {
      const target = round[index].word;
      typed = [];
      hinted = false;
      done = false;
      let mixed = shuffle([...target]);
      for (let i = 0; i < 20 && mixed.join('') === target; i++) mixed = shuffle(mixed);
      slots = make('div', 'slots');
      [...target].forEach(() => slots.append(make('span')));
      const row = make('div', 'letters');
      letters = mixed.map(ch => {
        const b = button(ch, 'letter', () => press(b));
        row.append(b);
        return b;
      });
      const controls = make('div', 'controls');
      controls.append(
        button('⌫ Undo', 'ghost', () => { const b = typed.pop(); if (b && !done) { b.disabled = false; draw(); } }),
        button('💡 First letter', 'ghost', () => {
          if (done) return;
          hinted = true;
          clear();
          press(letters.find(b => b.textContent === target[0]));
        }),
        button('Skip →', 'ghost', () => { if (!done) { done = true; next(); } }));
      stage.replaceChildren(make('p', 'clue', round[index].meaning), slots, row, controls);
      show();
    }
    document.addEventListener('keydown', e => {
      if (index >= round.length || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest('input, select, textarea')) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        const b = typed.pop();
        if (b && !done) { b.disabled = false; draw(); }
        return;
      }
      const b = letters.find(x => !x.disabled && x.textContent === e.key.toLowerCase());
      if (b) press(b);
    });
    word();
  }

  function balloons() {
    const round = shuffle(cards).slice(0, 10);
    let index = 0, score = 0, lives = 3, popped = 0;
    const show = () => stats('🎯 Word ' + Math.min(index + 1, round.length) + ' / ' + round.length,
      '❤️ Lives: ' + lives, '⭐ Score: ' + score);

    function end() {
      finish(lives > 0 ? 'You made it! 🎉' : 'No lives left', 'You popped ' + popped + ' of ' + round.length + ' words',
        score, round.slice(0, Math.min(index + 1, round.length)));
    }
    function word() {
      const target = round[index];
      const others = shuffle(cards.filter(c => c.word !== target.word)).slice(0, 3);
      const sky = make('div', 'sky');
      const meaning = make('p', 'clue', target.meaning);
      meaning.hidden = true;
      let answered = false;
      shuffle([target, ...others]).forEach(c => {
        const b = button(c.word, 'balloon', () => {
          if (answered) return;
          if (c === target) {
            answered = true;
            popped++;
            score += meaning.hidden ? 10 : 5;
          } else {
            lives--;
            if (lives <= 0) answered = true;
          }
          b.classList.add('popped');
          show();
          if (!answered) return;
          if (c !== target) [...sky.children].find(x => x.textContent === target.word).classList.add('answer-was');
          setTimeout(() => {
            if (lives <= 0 || index === round.length - 1) return end();
            index++;
            word();
            say(round[index].word);
          }, lives > 0 ? 700 : 1500);
        });
        sky.append(b);
      });
      const controls = make('div', 'controls');
      controls.append(
        button('🔊 Hear the word', '', () => { if (!say(target.word)) meaning.hidden = false; }),
        button('No sound? Show the meaning', 'ghost', () => { meaning.hidden = false; }));
      stage.replaceChildren(controls, meaning, sky);
      show();
    }
    // Browsers play speech only after a click, so the game waits for one.
    stage.replaceChildren(make('p', 'clue', 'Turn your sound on.'),
      button('Start', '', () => { word(); say(round[0].word); }));
    show();
  }

  function truefalse() {
    let score = 0, streak = 0, left = 60, queue = [], current, truth, timer, over = false;
    const missed = new Map();
    const word = make('h2', 'clue'), meaning = make('p', 'clue'), note = make('p', 'clue');
    const show = () => stats('⏱ ' + left + ' s', '🔥 Streak: ' + streak, '⭐ Score: ' + score);
    function ask() {
      if (!queue.length) queue = shuffle(cards);
      current = queue.pop();
      truth = Math.random() < 0.5;
      const other = shuffle(cards.filter(c => c !== current))[0];
      word.textContent = current.word;
      meaning.textContent = truth ? current.meaning : other.meaning;
    }
    function answer(yes) {
      if (over) return;
      if (yes === truth) {
        streak++;
        score += 10 + Math.min(streak - 1, 5) * 2;
        note.textContent = '✓ Correct';
      } else {
        streak = 0;
        missed.set(current.word, current);
        note.textContent = '✗ "' + current.word + '" means: ' + current.meaning;
      }
      show();
      ask();
    }
    function start() {
      const controls = make('div', 'controls');
      controls.append(button('✓ True', 'yes', () => answer(true)), button('✗ False', 'no', () => answer(false)));
      stage.replaceChildren(word, meaning, controls, note);
      document.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') answer(true);
        if (e.key === 'ArrowRight') answer(false);
      });
      ask();
      const end = Date.now() + 60000;
      timer = setInterval(() => {
        left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        show();
        if (left) return;
        over = true;
        clearInterval(timer);
        finish('Time is up! ⏱', missed.size ? 'Look again at the words you missed.' : 'No mistakes. Excellent!',
          score, [...missed.values()]);
      }, 250);
    }
    stage.replaceChildren(make('p', 'clue', 'Keys: ← for True, → for False.'), button('Start', '', start));
    show();
  }

  function rain() {
    const round = shuffle(cards).slice(0, 15);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let index = 0, score = 0, lives = 3, caught = 0, drops = [], y = 0, last = null, falling = false;
    const clue = make('p', 'clue'), sky = make('div', 'rain');
    const show = () => stats('🌧️ ' + Math.min(index + 1, round.length) + ' / ' + round.length,
      '❤️ Lives: ' + lives, '⭐ Score: ' + score);

    function next() {
      if (lives <= 0 || index >= round.length) {
        return finish(lives > 0 ? 'You stayed dry! 🎉' : 'Soaked! 🌧️',
          'You caught ' + caught + ' of ' + round.length + ' words', score,
          round.slice(0, Math.min(index, round.length)));
      }
      const target = round[index];
      clue.textContent = target.meaning;
      const words = shuffle([target, ...shuffle(cards.filter(c => c.word !== target.word)).slice(0, 2)]);
      drops = words.map((c, lane) => {
        const drop = button(c.word, 'drop', () => hit(drop, c === target));
        drop.style.left = (lane * 33.34) + '%';
        drop.dataset.lag = Math.random() * 30;
        if (c === target) drop.dataset.target = 'yes';
        return drop;
      });
      sky.replaceChildren(...drops);
      y = 0;
      last = null;
      falling = true;
      place();
      show();
      requestAnimationFrame(fall);
    }
    function place() {
      drops.forEach(d => { d.style.top = Math.max(0, y - Number(d.dataset.lag)) + 'px'; });
    }
    // Speed is in pixels per second and grows with every word. A hidden tab does not advance.
    function fall(now) {
      if (!falling) return;
      if (last !== null) y += Math.min(now - last, 50) / 1000 * ((calm ? 22 : 32) + index * 3);
      last = now;
      place();
      if (y >= sky.clientHeight - 48) return settle(false);
      requestAnimationFrame(fall);
    }
    function hit(drop, right) {
      if (!falling) return;
      if (right) return settle(true);
      lives--;
      drop.disabled = true;
      drop.classList.add('splashed');
      show();
      if (lives <= 0) settle(false, true);
    }
    function settle(right, alreadyCounted) {
      falling = false;
      if (right) {
        caught++;
        score += 10;
        say(round[index].word);
      } else if (!alreadyCounted) {
        lives--;
      }
      drops.find(d => d.dataset.target).classList.add('was');
      index++;
      show();
      setTimeout(next, right ? 600 : 1500);
    }
    stage.replaceChildren(button('Start', '', () => { stage.replaceChildren(clue, sky); next(); }));
    show();
  }

  /** Places words so that they cross; returns them with row, column and direction. */
  function layout(words) {
    const size = 12, grid = new Map(), placed = [];
    const at = (r, c) => grid.get(r + ',' + c);
    function crossings(word, r, c, down) {
      const dr = down ? 1 : 0, dc = down ? 0 : 1;
      if (at(r - dr, c - dc) || at(r + dr * word.length, c + dc * word.length)) return -1;
      let shared = 0;
      for (let i = 0; i < word.length; i++) {
        const y = r + dr * i, x = c + dc * i, there = at(y, x);
        if (there) {
          if (there.ch !== word[i] || there[down ? 'down' : 'across']) return -1;
          shared++;
        } else if (at(y - dc, x - dr) || at(y + dc, x + dr)) {
          return -1;
        }
      }
      return shared === word.length ? -1 : shared;
    }
    function fits(word, r, c, down) {
      const rows = [r, r + (down ? word.length - 1 : 0)], cols = [c, c + (down ? 0 : word.length - 1)];
      placed.forEach(p => {
        rows.push(p.row, p.row + (p.down ? p.word.length - 1 : 0));
        cols.push(p.col, p.col + (p.down ? 0 : p.word.length - 1));
      });
      return Math.max(...cols) - Math.min(...cols) < size && Math.max(...rows) - Math.min(...rows) < size + 4;
    }
    function put(item, row, col, down) {
      [...item.word].forEach((ch, i) => {
        const key = (row + (down ? i : 0)) + ',' + (col + (down ? 0 : i));
        const cell = grid.get(key) || { ch };
        cell[down ? 'down' : 'across'] = true;
        grid.set(key, cell);
      });
      placed.push({ ...item, row, col, down });
    }
    const queue = words.filter(w => /^[a-z]{3,11}$/.test(w.word)).sort((a, b) => b.word.length - a.word.length);
    if (!queue.length) return placed;
    put(queue.shift(), 0, 0, false);
    for (const item of queue) {
      if (placed.length >= 9) break;
      let best = null;
      for (const p of placed) {
        for (let i = 0; i < p.word.length; i++) {
          for (let j = 0; j < item.word.length; j++) {
            if (p.word[i] !== item.word[j]) continue;
            const down = !p.down;
            const r = down ? p.row - j : p.row + i, c = down ? p.col + i : p.col - j;
            const shared = crossings(item.word, r, c, down);
            if (shared > 0 && fits(item.word, r, c, down) && (!best || shared > best.shared)) best = { r, c, down, shared };
          }
        }
      }
      if (best) put(item, best.r, best.c, best.down);
    }
    return placed;
  }

  function crossword() {
    // A random mix, so that each game has different words.
    const placed = layout(shuffle(cards).slice(0, 18));
    if (placed.length < 3) {
      stage.textContent = 'These words do not cross each other. Press "New game" to try again.';
      return;
    }
    const top = Math.min(...placed.map(p => p.row)), side = Math.min(...placed.map(p => p.col));
    placed.forEach(p => { p.row -= top; p.col -= side; });
    placed.sort((a, b) => a.row - b.row || a.col - b.col);
    let number = 0, start = '';
    placed.forEach(p => {
      const key = p.row + ',' + p.col;
      if (key !== start) { number++; start = key; }
      p.number = number;
    });

    const cells = new Map();
    placed.forEach(p => {
      p.cells = [...p.word].map((ch, i) => {
        const r = p.row + (p.down ? i : 0), c = p.col + (p.down ? 0 : i), key = r + ',' + c;
        if (!cells.has(key)) {
          const input = make('input');
          input.maxLength = 1;
          input.autocomplete = 'off';
          input.spellcheck = false;
          input.setAttribute('autocapitalize', 'off');
          cells.set(key, { input, ch, r, c, words: [] });
        }
        const cell = cells.get(key);
        cell.words.push(p);
        return cell;
      });
    });
    const cols = Math.max(...[...cells.values()].map(x => x.c)) + 1;
    const board = make('div', 'crossword');
    board.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 36px))';
    let active = placed[0], hints = 0, over = false;
    const clueItems = new Map();
    const solved = () => placed.filter(p => p.cells.every(x => x.input.value.toLowerCase() === x.ch)).length;
    const show = () => stats('🔠 Words: ' + solved() + ' / ' + placed.length, '💡 Hints: ' + hints);

    function choose(p) {
      active = p;
      cells.forEach(x => x.input.classList.toggle('active', p.cells.includes(x)));
      clueItems.forEach((el, key) => el.classList.toggle('active', key === p));
    }
    function move(cell, step) {
      const i = active.cells.indexOf(cell) + step;
      if (active.cells[i]) active.cells[i].input.focus();
    }
    function check() {
      show();
      if (!over && solved() === placed.length) {
        over = true;
        setTimeout(() => finish('Crossword complete! 🎉', 'Solved in ' + seconds() + ' seconds with ' + hints + ' hints',
          Math.max(10, placed.length * 10 - hints * 5), placed), 700);
      }
    }
    cells.forEach(cell => {
      const box = make('div', 'cell');
      box.style.gridRow = cell.r + 1;
      box.style.gridColumn = cell.c + 1;
      const first = cell.words.find(p => p.cells[0] === cell);
      if (first) box.append(make('small', '', String(first.number)));
      cell.input.setAttribute('aria-label', 'Row ' + (cell.r + 1) + ', column ' + (cell.c + 1));
      cell.input.addEventListener('focus', () => {
        if (!cell.words.includes(active)) choose(cell.words[0]);
        cell.input.select();
      });
      // A second click on a crossing changes direction.
      cell.input.addEventListener('mousedown', () => {
        if (document.activeElement === cell.input && cell.words.length > 1) {
          choose(cell.words.find(p => p !== active));
        }
      });
      cell.input.addEventListener('input', () => {
        cell.input.value = cell.input.value.replace(/[^a-z]/gi, '').slice(-1);
        cell.input.classList.remove('bad');
        if (cell.input.value) move(cell, 1);
        check();
      });
      cell.input.addEventListener('keydown', e => {
        if (e.key === 'Backspace' && !cell.input.value) { e.preventDefault(); move(cell, -1); }
      });
      box.append(cell.input);
      board.append(box);
    });

    const clues = make('div', 'clues');
    [['Across', false], ['Down', true]].forEach(([title, down]) => {
      const list = make('div');
      list.append(make('h3', '', title));
      placed.filter(p => p.down === down).forEach(p => {
        const item = button(p.number + '. ' + p.meaning + ' (' + p.word.length + ')', 'clue-item', () => {
          choose(p);
          (p.cells.find(x => !x.input.value) || p.cells[0]).input.focus();
        });
        clueItems.set(p, item);
        list.append(item);
      });
      clues.append(list);
    });

    const controls = make('div', 'controls');
    controls.append(
      button('✓ Check', '', () => cells.forEach(x => {
        x.input.classList.toggle('bad', !!x.input.value && x.input.value.toLowerCase() !== x.ch);
      })),
      button('💡 Reveal a letter', 'ghost', () => {
        const x = active.cells.find(c => c.input.value.toLowerCase() !== c.ch);
        if (!x || over) return;
        hints++;
        x.input.value = x.ch;
        x.input.classList.remove('bad');
        check();
      }));
    stage.replaceChildren(board, controls, clues);
    choose(active);
    show();
  }

  function detective() {
    let index = 0, score = 0, solved = 0, tries = 0;
    const show = () => stats('🕵️ Case ' + (index + 1) + ' / ' + puzzles.length, '⭐ Score: ' + score);
    function next() {
      index++;
      if (index >= puzzles.length) {
        return finish('Case closed! 🎉', 'You solved ' + solved + ' of ' + puzzles.length + ' sentences without a miss',
          score, puzzles.map(p => {
            const words = p.sentence.split(' ');
            return { word: fix(words, p).join(' '), meaning: p.why };
          }));
      }
      puzzle();
    }
    // Puts the right text over the wrong words, keeping punctuation that follows them.
    function fix(words, p) {
      const at = Number(p.wrong);
      const original = p.original.split(' ').length;
      const tail = (words[at + original - 1].match(/[.,?!]+$/) || [''])[0];
      const out = [...words];
      out.splice(at, original, p.right + tail);
      return out;
    }
    function puzzle() {
      const p = puzzles[index];
      tries = 0;
      const words = p.sentence.split(' ');
      const at = Number(p.wrong), span = p.original.split(' ').length;
      const line = make('div', 'sentence'), help = make('p', 'clue', 'Tap the word that is wrong.');
      const answers = make('div', 'controls'), after = make('div', 'controls');
      let found = false;
      const buttons = words.map((w, i) => button(w, 'word-btn', () => {
        if (found) return;
        if (i < at || i >= at + span) {
          tries++;
          buttons[i].disabled = true;
          help.textContent = 'That word is fine. Try another.';
          return;
        }
        found = true;
        buttons.slice(at, at + span).forEach(b => b.classList.add('culprit'));
        help.textContent = 'Found it! What should it be?';
        shuffle(p.options.split('|')).forEach(option => {
          const choice = button(option, 'ghost', () => {
            if (option !== p.right) {
              tries++;
              choice.disabled = true;
              return;
            }
            if (!tries) solved++;
            score += Math.max(2, 10 - tries * 4);
            show();
            line.textContent = fix(words, p).join(' ');
            line.classList.add('good');
            answers.replaceChildren();
            help.textContent = p.why;
            after.append(button('Next →', '', next));
          });
          answers.append(choice);
        });
      }));
      line.append(...buttons);
      stage.replaceChildren(line, help, answers, after);
      show();
    }
    puzzle();
  }

  const games = { memory, scramble, balloons, truefalse, rain, crossword, detective };
  const needed = { memory: 6, scramble: 4, balloons: 4, truefalse: 4, rain: 4, crossword: 4 };
  if (kind === 'detective' ? !puzzles.length : cards.length < needed[kind]) {
    stage.textContent = 'There are not enough words at this level yet.';
    return;
  }
  games[kind]();
})();
