// Buttons with data-speak read their text aloud with the browser's own voice.
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-speak]');
  if (!button) return;
  if (!('speechSynthesis' in window)) return alert('Your browser does not support text to speech.');
  const u = new SpeechSynthesisUtterance(button.dataset.speak);
  u.lang = 'en-US';
  u.rate = Number(button.dataset.rate || 0.95);
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
});
