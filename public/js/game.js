// Turtle Race: the clock counts only while a question is waiting for an answer.
(() => {
  const game = document.getElementById('game');
  if (!game) return;
  const $ = id => document.getElementById(id);
  const cards = [...game.querySelectorAll('.q')];
  const total = cards.length;
  const bestKey = 'turtle-best-' + game.dataset.level + '-' + total;
  let index = -1, score = 0, spent = 0, since = null, timer = null, moveOn = null;
  const mistakes = [];

  const elapsed = () => spent + (since === null ? 0 : performance.now() - since);
  const tick = () => { $('clock').textContent = Math.floor(elapsed() / 1000); };
  const run = () => { since = performance.now(); game.classList.add('running'); };
  const pause = () => { spent = elapsed(); since = null; game.classList.remove('running'); tick(); };

  function readBest() {
    try { return Number(localStorage.getItem(bestKey)) || 0; } catch (e) { return 0; }
  }
  function showBest() {
    const best = readBest();
    $('best').textContent = best ? '🏆 Best: ' + best + ' s' : '';
  }

  function show(i) {
    clearTimeout(moveOn);
    if (index >= 0) cards[index].hidden = true;
    index = i;
    if (i >= total) return finish();
    cards[i].hidden = false;
    run();
  }

  function answer(button) {
    const card = cards[index];
    if (!card || card.classList.contains('answered')) return;
    card.classList.add('answered');
    pause();
    const correct = card.dataset.answer;
    const buttons = [...card.querySelectorAll('.answer')];
    buttons.forEach(b => {
      b.disabled = true;
      if (b.dataset.key === correct) b.classList.add('right');
    });
    if (button.dataset.key === correct) {
      score++;
      $('score').textContent = score;
      $('turtle').style.left = (score / total * 100) + '%';
      const current = index;
      moveOn = setTimeout(() => show(current + 1), 700);
      return;
    }
    button.classList.add('wrong');
    const explain = card.querySelector('.explain');
    explain.hidden = !explain.textContent;
    mistakes.push({
      question: card.querySelector('h2').textContent,
      right: buttons.find(b => b.dataset.key === correct)?.textContent || correct,
      explain: explain.textContent
    });
    const next = card.querySelector('.next');
    next.hidden = false;
    next.focus();
  }

  function finish() {
    clearInterval(timer);
    const seconds = Math.max(1, Math.round(spent / 1000));
    const perfect = score === total;
    $('clock').textContent = seconds;
    $('result').textContent = perfect ? '🎉 Your turtle reached the flag!' : 'Race over';
    let text = score + ' of ' + total + ' correct in ' + seconds + ' seconds.';
    // A best time only counts when every answer is correct.
    if (perfect && (!readBest() || seconds < readBest())) {
      try { localStorage.setItem(bestKey, seconds); } catch (e) { /* storage turned off */ }
      text += ' New best time!';
    }
    $('summary').textContent = text;
    mistakes.forEach(m => {
      const item = document.createElement('p');
      const q = document.createElement('strong');
      q.textContent = m.question;
      item.append(q, document.createElement('br'), 'Answer: ' + m.right + (m.explain ? ' — ' + m.explain : ''));
      $('mistakes').append(item);
    });
    $('done').hidden = false;
    showBest();
  }

  $('start').addEventListener('click', () => {
    $('intro').hidden = true;
    timer = setInterval(tick, 200);
    show(0);
  });
  $('again').addEventListener('click', () => location.reload());
  game.addEventListener('click', e => {
    const choice = e.target.closest('.answer');
    if (choice) answer(choice);
    else if (e.target.closest('.next')) show(index + 1);
  });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, select, textarea')) return;
    const card = cards[index];
    if (!card) return;
    const key = e.key.toUpperCase();
    const letter = 'ABCD'[Number(key) - 1] || key;
    const choice = card.querySelector('.answer[data-key="' + (/^[ABCD]$/.test(letter) ? letter : '') + '"]');
    if (choice) answer(choice);
    else if (e.key === 'Enter' && !card.querySelector('.next').hidden && !e.target.closest('button')) show(index + 1);
  });
  showBest();
})();
