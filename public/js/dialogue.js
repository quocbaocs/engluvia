// Reads a dialogue with a male or female voice for each speaker.
(() => {
  const lines = [...document.querySelectorAll('[data-line]')];
  if (!lines.length) return;
  const supported = 'speechSynthesis' in window;
  const audio = document.querySelector('main audio');

  // Browsers do not say whether a voice is male or female, so it is told from the voice name.
  const NAMES = {
    female: /\bfemale\b|zira|hazel|susan|samantha|victoria|karen|moira|tessa|fiona|serena|aria|jenny|libby|sonia|natasha|michelle|\bana\b|emma|\bava\b|allison|catherine|heera|linda|heather|salli|joanna|kimberly|olivia|clara/i,
    male: /\bmale\b|david|mark\b|george|\bguy\b|daniel|\balex\b|\bfred\b|\btom\b|ryan|james|richard|ravi|sean|rishi|aaron|arthur|christopher|\beric\b|roger|steffan|brian|andrew|william|thomas|oliver|liam/i
  };
  let voices = [];
  const load = () => {
    voices = speechSynthesis.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang));
  };
  if (supported) {
    load();
    speechSynthesis.addEventListener?.('voiceschanged', load);
  }

  /** One voice per speaker: a different one for each speaker of the same gender if possible. */
  function cast() {
    const roles = new Map(), used = { female: 0, male: 0, '': 0 };
    lines.forEach(line => {
      const who = line.dataset.speaker, gender = line.dataset.gender || '';
      if (roles.has(who)) return;
      const n = used[gender]++;
      const matching = gender ? voices.filter(v => NAMES[gender].test(v.name)) : [];
      let voice = null, pitch;
      if (matching.length) {
        voice = matching[n % matching.length];
        // The same voice again: shift it a little so two people can still be told apart.
        pitch = n < matching.length ? 1 : (n % 2 ? 0.85 : 1.15);
      } else {
        // No voice known to be of this gender (common on phones): change the pitch instead.
        const base = gender === 'female' ? 1.3 : gender === 'male' ? 0.7 : 1;
        pitch = base + (n % 2 ? (gender === 'male' ? 0.15 : -0.15) : 0);
        if (!gender && n % 2) pitch = 0.85;
      }
      roles.set(who, { voice, pitch });
    });
    return roles;
  }

  function utterance(line, roles) {
    const role = roles.get(line.dataset.speaker);
    const u = new SpeechSynthesisUtterance(line.dataset.line);
    u.lang = 'en-US';
    if (role.voice) {
      u.voice = role.voice;
      u.lang = role.voice.lang;
    }
    u.pitch = role.pitch;
    u.rate = 0.95;
    const mark = on => line.classList.toggle('speaking', on);
    u.onstart = () => mark(true);
    u.onend = u.onerror = () => mark(false);
    return u;
  }

  function stop() {
    if (supported) speechSynthesis.cancel();
    audio?.pause();
    lines.forEach(l => l.classList.remove('speaking'));
  }

  function read(chosen) {
    if (!supported) return alert('Your browser does not support text to speech.');
    stop();
    load();
    const roles = cast();
    chosen.forEach(line => speechSynthesis.speak(utterance(line, roles)));
  }

  document.querySelector('[data-play-all]')?.addEventListener('click', () => read(lines));
  document.querySelector('[data-stop]')?.addEventListener('click', stop);
  lines.forEach(line => line.querySelector('[data-play-line]')?.addEventListener('click', () => read([line])));
  window.addEventListener('pagehide', stop);
})();
