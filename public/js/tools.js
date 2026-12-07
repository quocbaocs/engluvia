const clean = s => s.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').trim().replace(/\s+/g, ' ');
const items = root => [...root.querySelectorAll('li')].map(li => ({ ...li.dataset }));
const say = (el, text, ok) => {
  el.textContent = text;
  el.className = ok === undefined ? '' : 'notice ' + (ok ? 'ok' : 'bad');
};

// Vocabulary Trainer
const trainer = document.getElementById('trainer');
if (trainer) {
  const queue = items(trainer);
  const total = queue.length;
  const form = trainer.querySelector('form');
  const feedback = trainer.querySelector('[data-feedback]');
  let done = 0;
  const show = () => {
    trainer.querySelector('[data-progress]').textContent = `Learned ${done}/${total}`;
    trainer.querySelector('[data-meaning-box]').textContent = queue.length ? queue[0].meaning : 'Done! 🎉';
    form.hidden = !queue.length;
  };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const word = queue.shift();
    const ok = clean(form.answer.value) === clean(word.term);
    if (ok) done++; else queue.push(word);
    say(feedback, ok ? 'Correct!' : `Answer: ${word.term}`, ok);
    form.reset();
    show();
  });
  show();
}

// Sentence Builder
const builder = document.getElementById('builder');
if (builder) {
  const list = items(builder);
  const answer = builder.querySelector('[data-answer]');
  const bank = builder.querySelector('[data-bank]');
  const feedback = builder.querySelector('[data-feedback]');
  let index = 0;
  const load = () => {
    const words = list[index].text.split(/\s+/);
    for (let i = words.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [words[i], words[j]] = [words[j], words[i]];
    }
    answer.replaceChildren();
    bank.replaceChildren(...words.map(word => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.textContent = word;
      chip.onclick = () => (chip.parentElement === bank ? answer : bank).append(chip);
      return chip;
    }));
    say(feedback, '');
  };
  builder.querySelector('[data-check]').onclick = () => {
    const built = [...answer.children].map(c => c.textContent).join(' ');
    const ok = clean(built) === clean(list[index].text);
    say(feedback, ok ? 'Correct!' : 'Not quite, try again.', ok);
  };
  builder.querySelector('[data-next]').onclick = () => { index = (index + 1) % list.length; load(); };
  load();
}

// Pronunciation Practice: compare recognised words with the model sentence
document.querySelectorAll('[data-record]').forEach(button => button.addEventListener('click', () => {
  const card = button.closest('[data-target]');
  const feedback = card.querySelector('[data-feedback]');
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return say(feedback, 'This browser does not support speech recognition.', false);
  const recognition = new Recognition();
  recognition.lang = 'en-US';
  button.disabled = true;
  say(feedback, 'Listening...');
  recognition.onresult = e => {
    const heard = e.results[0][0].transcript;
    const spoken = clean(heard).split(' ');
    const target = clean(card.dataset.target).split(' ');
    const missed = target.filter(word => {
      const at = spoken.indexOf(word);
      if (at < 0) return true;
      spoken.splice(at, 1);
      return false;
    });
    const score = Math.round(100 * (target.length - missed.length) / target.length);
    say(feedback, `${score}% match. Heard: "${heard}".` + (missed.length ? ` Practise: ${missed.join(', ')}` : ''),
      score >= 80);
  };
  recognition.onerror = () => say(feedback, 'Could not hear you. Check microphone permission.', false);
  recognition.onend = () => {
    button.disabled = false;
    if (feedback.textContent === 'Listening...') say(feedback, 'Nothing heard, please try again.', false);
  };
  recognition.start();
}));

// Grammar Checker
const checker = document.getElementById('checker');
if (checker) {
  const result = document.getElementById('checker-result');
  const add = (parent, tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  };
  checker.addEventListener('submit', async e => {
    e.preventDefault();
    const text = checker.elements.text.value;
    result.replaceChildren();
    add(result, 'p', 'Checking...');
    try {
      const response = await fetch(checker.action, { method: 'POST', body: new URLSearchParams(new FormData(checker)) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      result.replaceChildren();
      if (!data.matches.length) add(result, 'p', 'No mistakes found. Automatic tools can still miss some.');
      data.matches.forEach(match => {
        const card = add(result, 'div', '');
        card.className = 'panel';
        add(card, 'strong', text.substr(match.offset, match.length));
        add(card, 'p', match.message);
        const fixes = match.replacements.slice(0, 3).map(r => r.value).join(', ');
        if (fixes) add(card, 'p', 'Suggestions: ' + fixes);
      });
    } catch (error) {
      result.replaceChildren();
      add(result, 'p', error.message || 'Something went wrong, please try again.').className = 'notice bad';
    }
  });
}
