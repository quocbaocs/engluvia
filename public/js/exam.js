// Mock test page: clock, autosave, one-play audio, word count and speaking recorder.
(() => {
  const form = document.getElementById('exam');
  if (!form) return;
  const token = form.querySelector('input[name=_csrf]')?.value;
  const headers = token ? { 'X-CSRF-TOKEN': token } : {};
  const clock = document.getElementById('clock');
  const state = document.getElementById('save-state');
  const end = Date.now() + Number(form.dataset.seconds) * 1000;
  const pending = new Set();
  const recorders = new Set();
  let sent = false;

  const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  async function finish() {
    if (sent) return;
    sent = true;
    state.textContent = 'Saving...';
    // Stop open recordings and wait for their uploads, but never longer than the server grace period.
    recorders.forEach(r => r.state === 'recording' && r.stop());
    await new Promise(done => setTimeout(done, 300));
    await Promise.race([Promise.allSettled([...pending]), new Promise(done => setTimeout(done, 20000))]);
    form.submit();
  }

  function tick() {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    clock.textContent = mmss(left);
    clock.parentElement.classList.toggle('low', left <= 60);
    if (left === 0) finish();
  }
  tick();
  setInterval(tick, 500);

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!sent && confirm('Finish this section? You cannot come back to it.')) finish();
  });
  // Enter in a short-answer box must not end the section.
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
  });

  let dirty = false;
  form.addEventListener('input', () => { dirty = true; });
  setInterval(async () => {
    if (!dirty || sent) return;
    dirty = false;
    try {
      const response = await fetch(form.dataset.save, { method: 'POST', headers, body: new URLSearchParams(new FormData(form)) });
      if (!response.ok) throw new Error();
      state.textContent = 'Saved';
    } catch (e) {
      dirty = true;
      state.textContent = 'Not saved, check your connection';
    }
  }, 10000);

  // Listening audio plays once (remembered for this browser tab).
  document.querySelectorAll('[data-once]').forEach(button => {
    const audio = button.parentElement.querySelector('audio');
    const key = `played:${form.dataset.key}:${audio.getAttribute('src')}`;
    const used = () => { try { return sessionStorage.getItem(key); } catch (e) { return null; } };
    if (used()) button.disabled = true;
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await audio.play();
        try { sessionStorage.setItem(key, '1'); } catch (e) { /* storage unavailable */ }
      } catch (e) {
        button.disabled = false;
        alert('The audio could not be played.');
      }
    });
  });

  document.querySelectorAll('textarea.essay').forEach(area => {
    const out = area.parentElement.querySelector('[data-words]');
    const count = () => {
      const words = area.value.trim().split(/\s+/).filter(Boolean).length;
      out.textContent = `${words} words` + (Number(area.dataset.min) ? ` (aim for at least ${area.dataset.min})` : '');
    };
    area.addEventListener('input', count);
    count();
  });

  // Speaking: preparation countdown, timed recording, upload.
  const wait = (seconds, show) => new Promise(done => {
    let left = seconds;
    if (left <= 0) return done();
    show(left);
    const timer = setInterval(() => {
      if (--left <= 0 || sent) { clearInterval(timer); done(); } else show(left);
    }, 1000);
  });

  document.querySelectorAll('.speaking').forEach(box => {
    const button = box.querySelector('[data-start]');
    const status = box.querySelector('[data-status]');
    let recorder = null;
    button.addEventListener('click', async () => {
      if (recorder && recorder.state === 'recording') return recorder.stop();
      if (!navigator.mediaDevices || !window.MediaRecorder) {
        status.textContent = 'This browser cannot record. Use a recent browser over HTTPS.';
        return;
      }
      button.disabled = true;
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (e) {
        status.textContent = 'Microphone access was not allowed.';
        button.disabled = false;
        return;
      }
      await wait(Number(box.dataset.prep), s => { status.textContent = `Prepare: ${s}s`; });
      if (sent) return stream.getTracks().forEach(t => t.stop());
      const chunks = [];
      recorder = new MediaRecorder(stream, { audioBitsPerSecond: 64000 });
      recorders.add(recorder);
      let timer;
      recorder.ondataavailable = e => chunks.push(e.data);
      recorder.onstop = () => {
        clearInterval(timer);
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType });
        button.textContent = '🎤 Record again';
        button.disabled = false;
        status.textContent = 'Uploading...';
        const data = new FormData();
        data.append('file', blob, 'answer');
        const upload = fetch(box.dataset.url, { method: 'POST', headers, body: data }).then(response => {
          if (!response.ok) throw new Error();
          status.textContent = 'A recording is saved.';
          let player = box.querySelector('audio');
          if (!player) {
            player = document.createElement('audio');
            player.controls = true;
            box.append(player);
          }
          player.src = URL.createObjectURL(blob);
        }).catch(() => { status.textContent = 'Upload failed. Please record again.'; });
        pending.add(upload);
      };
      recorder.start();
      button.textContent = '⏹ Stop';
      button.disabled = false;
      let left = Number(box.dataset.speakTime);
      status.textContent = `Recording: ${left}s`;
      timer = setInterval(() => {
        if (--left <= 0) recorder.stop();
        else status.textContent = `Recording: ${left}s`;
      }, 1000);
    });
  });
})();
