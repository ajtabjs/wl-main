// Unkrillion in-page game (server: src/unkrillion.mjs). Reuses the mode game layer from
// src/content/mode-pages.mjs, swapping the answer box for four prompt buttons.
import { TIERS, ROUND_MS } from './rules.mjs';
import { unkrillionApi as api } from './offline-unkrillion.mjs';
import { Sound } from './sound.mjs';
import { track } from './analytics.mjs';

const $ = id => document.getElementById(id);
const root = $('mg');
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sound = new Sound();
sound.mute(!!read('ok:settings', {}).muted);
const BEST = 'ok:mode-best:unkrillion';
let rounds = [], round = 0, score = 0, picks = [], phase = 'idle', closesAt = 0, frame = 0, busy = false;

const show = view => { for (const id of ['mg-card', 'mg-result', 'mg-end']) $(id).hidden = id !== view; };
function hud() {
  $('mg-depth').textContent = (score * 10).toLocaleString('en-US') + ' m';
  $('mg-score').textContent = score;
  $('mg-round').textContent = `${Math.min(round + 1, rounds.length)}/${rounds.length}`;
}
function options() {
  let box = $('uk-options');
  if (!box) { box = document.createElement('div'); box.id = 'uk-options'; box.className = 'uk-options'; $('mg-form').after(box); }
  return box;
}
function showRound() {
  const r = rounds[round];
  phase = 'answering'; show('mg-card'); hud();
  $('mg-cat').textContent = `UNKRILLION · ROUND ${round + 1} OF ${rounds.length}`;
  $('mg-prompt').textContent = r.answer;
  $('mg-msg').textContent = 'Under which prompt is this answer the rarest?';
  options().innerHTML = r.options.map((o, i) => `<button type="button" class="mg-btn uk-opt" data-id="${esc(o.id)}"><b>${'ABCD'[i]}</b> ${esc(o.text)}</button>`).join('');
  options().querySelector('button')?.focus({ preventScroll: true });
  closesAt = Date.now() + ROUND_MS;
  sound.event('begin');
  cancelAnimationFrame(frame); frame = requestAnimationFrame(tick);
}
function tick() {
  if (phase !== 'answering') return;
  const left = Math.max(0, closesAt - Date.now());
  $('mg-timer').style.width = (left / ROUND_MS * 100).toFixed(2) + '%';
  $('mg-timer').classList.toggle('low', left < 6000);
  $('mg-clock').textContent = Math.ceil(left / 1000) + 's';
  if (left <= 0) return pick(null);
  frame = requestAnimationFrame(tick);
}
async function pick(id) {
  if (phase !== 'answering' || busy) return;
  busy = true; phase = 'checking'; cancelAnimationFrame(frame);
  options().querySelectorAll('button').forEach(b => { b.disabled = true; b.classList.toggle('picked', b.dataset.id === id); });
  const r = rounds[round];
  try {
    const res = await api('check', { answer: r.answer, promptId: id, options: r.options.map(o => o.id) });
    score += res.score; picks.push({ tier: res.tier, best: Math.max(0, ...res.reveal.map(x => x.tier ? TIERS[x.tier].score : 0)) });
    showResult(r, id, res);
  } catch (e) { phase = 'answering'; $('mg-msg').textContent = e.message; options().querySelectorAll('button').forEach(b => { b.disabled = false; }); }
  finally { busy = false; }
}
function showResult(r, id, res) {
  phase = 'result'; show('mg-result'); hud();
  const name = res.tier ? TIERS[res.tier].name : id ? 'Decoy!' : 'Out of time';
  const color = res.tier ? TIERS[res.tier].color : '#ff5d8f';
  const list = r.options.map((o, i) => { const t = res.reveal[i]?.tier; return `<li class="${o.id === id ? 'you' : ''}" style="--tc:${t ? TIERS[t].color : '#ff5d8f'}"><span>${esc(o.text)}</span><b>${t ? `${esc(TIERS[t].name)} · ${TIERS[t].score}` : 'not accepted · 0'}</b></li>`; }).join('');
  const card = $('mg-result');
  card.style.setProperty('--band', color);
  card.innerHTML = `<p class="mg-band">${esc(name)}</p><p class="mg-points">${res.score ? '+' + res.score : '0'} <small>“${esc(r.answer)}”</small></p><ol class="uk-reveal">${list}</ol><button type="button" class="mg-btn primary" id="mg-next">${round + 1 >= rounds.length ? 'SEE YOUR RUN ▶' : 'NEXT ROUND ▶'}</button>`;
  $('mg-next').addEventListener('click', next);
  $('mg-next').focus({ preventScroll: true });
  sound.event(res.tier || 'miss');
  if (res.tier === 'krillion' || res.tier === 'deepcut') root.classList.add('flash'), setTimeout(() => root.classList.remove('flash'), 700);
  track('Mode Answer', { mode: 'unkrillion', round: round + 1, tier: res.tier || 'miss', score: res.score });
}
function next() {
  round += 1;
  if (round >= rounds.length) return showEnd();
  showRound();
}
function titleFor(s) {
  if (s >= 550) return ['Question Master', 'You always know where an answer hides deepest.'];
  if (s >= 400) return ['Deep Reader', 'You see past the obvious prompt most of the time.'];
  if (s >= 250) return ['Schooler', 'Solid picks, with a few deep cuts left on the table.'];
  return ['Plankton', 'Look for the prompt where the answer is a surprise, not the obvious one.'];
}
function showEnd() {
  phase = 'done'; show('mg-end');
  const best = read(BEST, 0), record = score > best;
  if (record) write(BEST, score);
  const [title, line] = titleFor(score), perfect = picks.filter(p => p.tier && TIERS[p.tier].score === p.best).length;
  const shareLine = `PlayKrillion Unkrillion ⇄ ${score}/700\n${picks.map(p => !p.tier ? '🟥' : TIERS[p.tier].score === p.best ? '🌟' : TIERS[p.tier].emoji).join('')}`;
  $('mg-end').innerHTML = `<p class="mg-eyebrow">UNKRILLION RUN COMPLETE</p><h2 class="mg-headline">${esc(title)}</h2><p class="mg-detail">${esc(line)}</p><div class="mg-stats"><div><b>${score}</b><span>of 700</span></div><div><b>${perfect}/${picks.length}</b><span>best picks</span></div><div><b>${record ? 'NEW' : Math.max(best, score)}</b><span>${record ? 'personal best!' : 'your best'}</span></div></div><div class="mg-row"><button type="button" class="mg-btn primary" id="mg-share">SHARE</button><button type="button" class="mg-btn" id="mg-again">PLAY AGAIN</button><button type="button" class="mg-btn" id="mg-close">BACK TO PAGE</button></div>`;
  $('mg-share').addEventListener('click', async () => {
    const text = `${shareLine}\n${location.origin + location.pathname}`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); $('mg-share').textContent = 'COPIED!'; } } catch { /* cancelled */ }
  });
  $('mg-again').addEventListener('click', start);
  $('mg-close').addEventListener('click', close);
  sound.event('sink');
  track('Mode Completed', { mode: 'unkrillion', score, prompts: picks.length, best: perfect, record });
}
function close() { cancelAnimationFrame(frame); phase = 'idle'; root.hidden = true; document.body.classList.remove('mg-open'); }
async function start() {
  root.hidden = false; document.body.classList.add('mg-open'); root.dataset.mode = 'unkrillion';
  root.querySelector('.mg-air').hidden = true; $('mg-form').hidden = true;
  rounds = []; round = 0; score = 0; picks = []; phase = 'loading';
  show('mg-card'); options().innerHTML = '';
  $('mg-cat').textContent = 'UNKRILLION'; $('mg-prompt').textContent = 'Diving in…'; $('mg-msg').textContent = ''; $('mg-clock').textContent = '';
  await sound.init();
  try {
    ({ rounds } = await api('start'));
    if (!rounds.length) throw new Error('No rounds available right now. Please retry.');
    track('Mode Started', { mode: 'unkrillion', resumed: false });
    showRound();
  } catch (e) { $('mg-prompt').textContent = 'The signal is lost.'; $('mg-msg').textContent = e.message; }
}
document.addEventListener('click', e => {
  const opt = e.target.closest('.uk-opt');
  if (opt) return pick(opt.dataset.id);
  if (e.target.closest('[data-start="unkrillion"]')) { e.preventDefault(); start(); }
});
document.addEventListener('keydown', e => {
  if (root.hidden) return;
  if (e.key === 'Escape') return close();
  const i = 'abcd1234'.indexOf(e.key.toLowerCase()) % 4;
  if (phase === 'answering' && e.key.length === 1 && i >= 0) { const b = options().querySelectorAll('button')[i]; if (b) pick(b.dataset.id); }
});
$('mg-quit').addEventListener('click', close);
if (location.hash === '#play') start();
window.render_mode_to_text = () => JSON.stringify({ phase, round, score, answer: rounds[round]?.answer ?? null, options: rounds[round]?.options.length ?? 0 });
