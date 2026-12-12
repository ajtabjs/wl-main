// In-page game for Krillion Endless and Noillirk (server: src/modes.mjs). The landing page stays
// underneath for search engines; the game opens as a full-screen layer over it.
import { TIERS, ROUND_MS } from './rules.mjs';
import { modeApi as api } from './offline-modes.mjs';
import { Sound } from './sound.mjs';
import { track } from './analytics.mjs';
import { NOILLIRK_BANDS, noillirkBand, noillirkTitle, zoneAt, milestonesBetween, AIR } from './mode-rules.mjs';

const $ = id => document.getElementById(id);
const root = $('mg');
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sound = new Sound();
sound.mute(!!read('ok:settings', {}).muted);
let mode = null, duelCode = null, hosted = false, game = null, offset = 0, sending = false, timeoutSent = false, frame = 0, phase = 'idle', shownDepth = 0;
const now = () => Date.now() + offset;
const reverse = () => mode === 'noillirk' || mode === 'noillirk-daily';
const saveKey = m => 'ok:mode:' + m;

function setGame(state) {
  game = state; offset = typeof state.serverNow === 'number' ? state.serverNow - Date.now() : 0;
  if (state.mode === 'duel') { duelCode = state.duel; if (!state.completed) write(saveKey('duel'), { runId: state.runId, duel: state.duel, hosted }); else if (read(saveKey('duel'), null)?.runId === state.runId) write(saveKey('duel'), null); }
  else write(saveKey(state.mode), state.completed ? null : { runId: state.runId, date: state.date });
  hud();
}
// Endless sinks from the surface; Noillirk starts in the trench and climbs: 700 points breaks the surface.
const depthOf = score => reverse() ? Math.max(0, 7000 - score * 10) : score * 10;
function hud() {
  const depth = depthOf(game.score);
  $('mg-depth').textContent = depth.toLocaleString('en-US') + ' m';
  $('mg-score').textContent = game.score;
  const shown = Math.max(1, game.round + (game.roundStart === null ? 0 : 1)); // the prompt on screen, not the next one
  $('mg-round').textContent = game.rounds ? `${Math.min(shown, game.rounds)}/${game.rounds}` : String(shown);
  root.querySelectorAll('.mg-air span').forEach((s, i) => s.classList.toggle('empty', i >= game.air));
  root.querySelector('.mg-air').setAttribute('aria-label', `${game.air} of ${AIR} air tanks left`);
  moveKrill(depth);
}
function moveKrill(depth) {
  const from = shownDepth; shownDepth = depth;
  // Shaft ticks scroll with depth; the krill sits higher the shallower it is (Noillirk climbs).
  root.style.setProperty('--depth', depth);
  root.style.setProperty('--sea', Math.min(1, depth / 7000).toFixed(3));
  $('mg-zone').textContent = reverse() ? (depth === 0 ? 'Surface!' : `${depth.toLocaleString('en-US')} m below the surface`) : zoneAt(depth);
  if (!reverse()) for (const m of milestonesBetween(from, depth)) toast(m >= 11000 ? `${m.toLocaleString('en-US')} m: deeper than the Mariana Trench` : `${m.toLocaleString('en-US')} m · ${zoneAt(m)}`);
  else if (from > 0 && depth === 0) toast('You broke the surface!');
}
let toastTimer = 0;
function toast(text) { const t = $('mg-toast'); t.textContent = text; t.hidden = false; t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600); }

function show(view) {
  for (const id of ['mg-card', 'mg-result', 'mg-end']) $(id).hidden = id !== view;
}
function showRound() {
  phase = 'preview'; timeoutSent = false;
  show('mg-card');
  $('mg-cat').textContent = (game.prompt.category || (reverse() ? 'Noillirk' : 'Endless')).toUpperCase() + (game.rounds ? ` · PROMPT ${game.round + 1} OF ${game.rounds}` : ` · PROMPT ${game.round + 1}`);
  $('mg-prompt').textContent = game.prompt.text;
  $('mg-msg').textContent = reverse() ? 'The more people say it, the higher you climb.' : 'Rarer answers sink deeper.';
  const input = $('mg-input'); input.value = ''; input.disabled = true;
  $('mg-submit').disabled = true; $('mg-pass').disabled = true;
  cancelAnimationFrame(frame); frame = requestAnimationFrame(tick);
}
function tick() {
  if (!game || game.completed || !['preview', 'answering'].includes(phase)) return;
  const t = now(), opens = game.roundStart, closes = opens + ROUND_MS;
  if (t < opens) {
    $('mg-timer').style.width = '100%';
    $('mg-clock').textContent = 'GET READY · ' + Math.ceil((opens - t) / 1000);
  } else {
    if (phase === 'preview') { phase = 'answering'; const input = $('mg-input'); input.disabled = false; $('mg-submit').disabled = false; $('mg-pass').disabled = false; input.focus({ preventScroll: true }); sound.event('begin'); }
    const left = Math.max(0, closes - t);
    $('mg-timer').style.width = (left / ROUND_MS * 100).toFixed(2) + '%';
    $('mg-timer').classList.toggle('low', left < 6000);
    $('mg-clock').textContent = Math.ceil(left / 1000) + 's';
    if (left <= 0 && !timeoutSent) { timeoutSent = true; return send({ timeout: true, answer: $('mg-input').value }); }
  }
  frame = requestAnimationFrame(tick);
}
async function send(extra) {
  if (sending || !game) return;
  sending = true;
  try {
    const body = await api('answer', { runId: game.runId, round: game.round, answer: $('mg-input').value, ...extra });
    if (body.rejected) {
      sound.event('reject');
      $('mg-msg').textContent = body.message;
      const card = $('mg-card'); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      $('mg-input').select();
      return;
    }
    phase = 'result'; cancelAnimationFrame(frame);
    if (body.alreadyScored) { setGame(body.state); return next(); }
    setGame(body.state);
    showResult(body.result);
  } catch (e) { $('mg-msg').textContent = e.message; }
  finally { sending = false; }
}
function showResult(r) {
  show('mg-result');
  const card = $('mg-result');
  let name, color, sub = '';
  if (reverse()) {
    const band = noillirkBand(r.rank); name = band ? band.name : r.passed ? 'Passed' : 'No answer'; color = band?.color || '#ff5d8f';
    if (r.board?.length) sub = `<p class="mg-board-h">Top of the board <small>(est.)</small></p><ol class="mg-board">${r.board.map((a, i) => `<li class="${a === r.answer ? 'you' : ''}"><b>#${i + 1}</b> ${esc(a)}</li>`).join('')}</ol>`;
  } else {
    name = r.tier ? TIERS[r.tier].name : r.passed ? 'No catch' : 'Out of time'; color = r.tier ? TIERS[r.tier].color : '#ff5d8f';
    if (r.airDelta < 0) sub = game.air > 0 ? `<p class="mg-air-msg">One air tank used. ${game.air} left.</p>` : '<p class="mg-air-msg">That was your last air tank.</p>';
    if (r.airDelta > 0) sub = '<p class="mg-air-msg gain">The gem refilled an air tank!</p>';
  }
  card.style.setProperty('--band', color);
  card.innerHTML = `<p class="mg-band">${esc(name)}</p><p class="mg-points">${r.score ? '+' + r.score : '0'} <small>${reverse() ? (r.score ? `▲ ${r.score * 10} m` : 'no climb') : (r.score ? `▼ ${r.score * 10} m` : 'no depth')}</small></p>${r.answer ? `<p class="mg-your">“${esc(r.answer)}”${r.corrected ? ' <small>(spelling fixed)</small>' : ''}</p>` : ''}${sub}<button type="button" class="mg-btn primary" id="mg-next">${game.completed ? 'SEE YOUR RUN ▶' : 'NEXT PROMPT ▶'}</button>`;
  $('mg-next').addEventListener('click', next);
  $('mg-next').focus({ preventScroll: true });
  sound.event(r.tier ? (reverse() ? (r.rank && r.rank <= 3 ? 'krillion' : 'plankton') : r.tier) : 'miss');
  if (r.tier === 'krillion' || (reverse() && r.rank === 1)) root.classList.add('flash'), setTimeout(() => root.classList.remove('flash'), 700);
  track('Mode Answer', { mode, round: r.round + 1, tier: r.tier || 'miss', rank: r.rank ?? null, score: r.score });
}
async function next() {
  if (game.completed) return showEnd();
  try { setGame(await api('next', { runId: game.runId })); showRound(); }
  catch (e) { $('mg-msg').textContent = e.message; show('mg-card'); }
}
async function showEnd() {
  phase = 'done'; show('mg-end');
  const bestKey = 'ok:mode-best:' + mode, best = read(bestKey, 0), record = game.score > best;
  if (record) write(bestKey, game.score);
  const results = game.results, gems = results.filter(r => r.tier === 'krillion').length, prompts = results.length;
  let headline, detail, shareLine;
  if (mode === 'duel') return showDuelEnd();
  if (reverse()) {
    const [title, line] = noillirkTitle(game.score);
    headline = title; detail = line;
    shareLine = `PlayKrillion Noillirk${game.dayNumber ? ' #' + game.dayNumber : ''} ▲ ${game.score}/700\n${results.map(r => ({ top1: '🟨', top3: '🟦', top5: '🟩', top10: '⬜', off: '⬛' }[r.band] || '🟥')).join('')}`;
  } else {
    headline = `${(game.score * 10).toLocaleString('en-US')} m`; detail = `${prompts} prompts · ${gems} gem${gems === 1 ? '' : 's'} · ${zoneAt(game.score * 10)}`;
    shareLine = `PlayKrillion Endless 🦐 ${(game.score * 10).toLocaleString('en-US')} m in ${prompts} prompts`;
  }
  const url = location.origin + location.pathname;
  $('mg-end').innerHTML = `<p class="mg-eyebrow">${reverse() ? (game.dayNumber ? `NOILLIRK #${game.dayNumber} COMPLETE` : 'NOILLIRK PRACTICE COMPLETE') : 'ENDLESS RUN OVER'}</p><h2 class="mg-headline">${esc(headline)}</h2><p class="mg-detail">${esc(detail)}</p><div class="mg-stats"><div><b>${game.score}</b><span>points</span></div><div><b>${prompts}</b><span>prompts</span></div><div><b>${record ? 'NEW' : Math.max(best, game.score)}</b><span>${record ? 'personal best!' : 'your best'}</span></div></div><div class="mg-row"><button type="button" class="mg-btn primary" id="mg-share">SHARE</button><button type="button" class="mg-btn" id="mg-again">${reverse() && mode === 'noillirk-daily' ? 'PRACTICE ∞' : 'PLAY AGAIN'}</button><button type="button" class="mg-btn" id="mg-close">BACK TO PAGE</button></div><div class="mg-lb" id="mg-lb"></div>`;
  $('mg-share').addEventListener('click', async () => {
    const text = `${shareLine}\n${url}`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); $('mg-share').textContent = 'COPIED!'; } } catch { /* cancelled */ }
  });
  $('mg-again').addEventListener('click', () => start(mode === 'noillirk-daily' ? 'noillirk' : mode));
  $('mg-close').addEventListener('click', close);
  sound.event(reverse() ? 'surface' : 'sink');
  track('Mode Completed', { mode, score: game.score, prompts, gems, record });
  const lbMode = mode === 'endless' ? 'endless' : mode === 'noillirk-daily' ? 'noillirk-daily' : null;
  if (lbMode) api(`board?mode=${lbMode}&period=week`).then(b => { $('mg-lb').innerHTML = b.rows.length ? `<p class="mg-eyebrow">THIS WEEK’S ${lbMode === 'endless' ? 'DEEPEST DIVES' : 'NOILLIRK SCORES'}</p><ol>${b.rows.map(r => `<li class="${r.you ? 'you' : ''}"><b>${r.rank}</b><span>${esc(r.name)}</span><em>${lbMode === 'endless' ? (r.score * 10).toLocaleString('en-US') + ' m' : r.score}</em></li>`).join('')}</ol>` : ''; }).catch(() => {});
}
function open() { root.hidden = false; document.body.classList.add('mg-open'); }
function close() { cancelAnimationFrame(frame); phase = 'idle'; root.hidden = true; document.body.classList.remove('mg-open'); refreshButtons(); }

async function start(m, resume = null, code = null) {
  mode = m; duelCode = code; hosted = m === 'duel' && !code; open(); show('mg-card');
  root.dataset.mode = m; shownDepth = reverse() ? 7000 : 0;
  $('mg-prompt').textContent = 'Diving in…'; $('mg-msg').textContent = '';
  await sound.init();
  try {
    let state = null;
    if (resume) state = await api('state?run=' + encodeURIComponent(resume)).catch(() => null);
    if (!state) state = await api('start', { mode: m, ...(code ? { duel: code } : {}) });
    setGame(state);
    track('Mode Started', { mode: m, resumed: !!resume });
    if (state.completed) return showEnd();
    if (state.roundStart === null) return next();
    showRound();
  } catch (e) { $('mg-prompt').textContent = 'The signal is lost.'; $('mg-msg').textContent = e.message; }
}
/** The saved run a [data-start] button should resume, if any. */
function resumable(b) {
  const m = b.dataset.start, saved = read(saveKey(m), null);
  if (!saved) return null;
  if (m === 'noillirk-daily' && saved.date !== new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })) return null;
  if (m === 'duel' && (b.dataset.duel ? saved.duel !== b.dataset.duel : !saved.hosted)) return null;
  return saved.runId;
}
function refreshButtons() {
  for (const b of document.querySelectorAll('[data-start]')) {
    const live = !!resumable(b);
    if (!b.dataset.label) b.dataset.label = b.innerHTML;
    b.innerHTML = live ? b.dataset.label.replace(/BEGIN ASCENT|START ENDLESS RUN|PRACTICE ∞|CREATE A DUEL LINK|ACCEPT THE DUEL/, 'CONTINUE RUN') : b.dataset.label;
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-start]');
  if (!b) return;
  e.preventDefault();
  start(b.dataset.start, resumable(b), b.dataset.duel || null);
});
$('mg-form').addEventListener('submit', e => { e.preventDefault(); if (phase === 'answering' && $('mg-input').value.trim()) { sound.event('submit'); send({}); } });
$('mg-pass').addEventListener('click', () => { if (phase === 'answering') send({ pass: true }); });
$('mg-quit').addEventListener('click', close);
$('mg-input').addEventListener('input', () => sound.event('blub'));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !root.hidden) close(); });
refreshButtons();
if (location.hash === '#play') { const b = document.querySelector('[data-start]'); if (b) b.click(); }
window.render_mode_to_text = () => JSON.stringify({ duel: duelCode, phase, round: game?.round ?? null, air: game?.air ?? null, score: game?.score ?? null, prompt: game?.prompt?.text ?? null, completed: !!game?.completed, bands: NOILLIRK_BANDS.length });

// ---------- duel links ----------
const TIER_EMOJI = { plankton: '🫧', tooclever: '🤡', schooler: '🐟', rare: '🦑', deepcut: '🏮', krillion: '🌟' };
function showDuelEnd() {
  const link = `${location.origin}/krillion-1v1/d/${game.duel}`, gems = game.results.filter(r => r.tier === 'krillion').length;
  $('mg-end').innerHTML = `<p class="mg-eyebrow">DUEL ${esc(game.duel)} · YOUR RUN IS IN</p><h2 class="mg-headline">${game.score} points</h2><p class="mg-detail">${game.results.map(r => TIER_EMOJI[r.tier] || '⬛').join('')} · ${gems} gem${gems === 1 ? '' : 's'} · ${(game.score * 10).toLocaleString('en-US')} m</p><div class="mg-link"><label for="mg-link">Challenge link</label><input id="mg-link" readonly value="${esc(link)}"><button type="button" class="mg-btn primary" id="mg-copy">COPY LINK</button></div><div class="mg-row"><button type="button" class="mg-btn" id="mg-share">SHARE</button><button type="button" class="mg-btn" id="mg-close">BACK TO PAGE</button></div><div class="mg-lb mg-duel" id="mg-lb"><p class="mg-detail">Loading the duel board…</p></div>`;
  $('mg-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link); $('mg-copy').textContent = 'COPIED!'; } catch { $('mg-link').select(); } track('Duel Link Copied', { code: game.duel }); });
  $('mg-share').addEventListener('click', async () => {
    const text = `I scored ${game.score} in a Krillion duel ${game.results.map(r => TIER_EMOJI[r.tier] || '⬛').join('')}. Same seven prompts, can you beat it?\n${link}`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); $('mg-share').textContent = 'COPIED!'; } } catch { /* cancelled */ }
  });
  $('mg-close').addEventListener('click', close);
  sound.event('sink');
  track('Mode Completed', { mode, score: game.score, prompts: game.results.length, gems, hosted });
  loadDuelBoard(game.duel);
}
export async function loadDuelBoard(code) {
  let info;
  try { info = await api('duel?code=' + encodeURIComponent(code)); } catch { return; }
  const html = duelBoardHtml(info);
  if ($('mg-lb') && mode === 'duel') $('mg-lb').innerHTML = html;
  const page = document.getElementById('duel-board');
  if (page) page.innerHTML = html;
}
function duelBoardHtml(info) {
  if (!info.youFinished) return `<p>${info.finished} diver${info.finished === 1 ? '' : 's'} finished this duel. Play your run to see their scores and answers.</p>`;
  if (info.entries.length < 2) return '<p>You are the first to finish. Send the link: everyone who plays it shows up here.</p>';
  const shown = info.entries.slice(0, 4);
  const rows = info.prompts.map((p, i) => `<tr><th scope="row">${esc(p)}</th>${shown.map(e => { const a = e.answers.find(x => x.round === i); return `<td class="t-${a?.tier || 'miss'}">${a?.answer ? esc(a.answer) : '—'}<small>${a?.score || 0}</small></td>`; }).join('')}</tr>`).join('');
  return `<ol class="mg-standings">${info.entries.map(e => `<li class="${e.you ? 'you' : ''}"><b>${e.place}</b><span>${esc(e.name)}${e.host ? ' · host' : ''}</span><em>${e.score}</em></li>`).join('')}</ol><div class="md-table"><table class="mg-compare"><thead><tr><th>Prompt</th>${shown.map(e => `<th>${esc(e.name)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
const board = document.getElementById('duel-board');
if (board) loadDuelBoard(board.dataset.duel);
