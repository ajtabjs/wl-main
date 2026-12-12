// /krillion-themes: marks each dive the diver has played (best score from the local dive log)
// and points each theme's button at the first dive not played yet.
const KEY = 'ok:dives';
let log = {};
try { log = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { log = {}; }
for (const card of document.querySelectorAll('.theme-card[data-pack]')) {
  let next = null;
  card.querySelectorAll('[data-dive]').forEach((el, i) => {
    const best = log[el.dataset.dive]?.best;
    if (best || best === 0) { el.textContent = best + ' pts'; el.closest('a').classList.add('played'); }
    else if (next === null) next = i + 1;
  });
  const cta = card.querySelector('.theme-play'), name = cta.textContent.replace(/^PLAY | ▼$/g, '');
  if (next && next > 1) { cta.textContent = `CONTINUE: ${name} #${next} ▼`; cta.href = cta.getAttribute('href') + '?dive=' + next; }
  else if (!next) cta.textContent = `REPLAY ${name} ▼`;
}
