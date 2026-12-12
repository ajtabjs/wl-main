import {offlineApi} from './offline.mjs';
// Unlimited dives on the client: per-dive bests kept in this browser, which dive
// comes next, and the Dive Log grid. Scores never leave the browser except as normal runs.
import { bandFor, TIERS } from './rules.mjs';
import { tierImage } from './presentation.mjs';

const KEY = 'ok:dives';
// On a themed pack page (/krillion-geography) the body names the pack; its dive numbers start
// above Unlimited's, and players see them counted from 1 within the pack.
const PACK = typeof document === 'undefined' ? {} : document.body.dataset;
export const diveNo = n => n - (Number(PACK.packBase) || 0);
export const seriesName = PACK.packName || 'Unlimited';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };

let list = null;
export async function dives() {
  if (!list) {
    list = (await offlineApi('unlimited' + (PACK.pack ? '?pack=' + PACK.pack : ''))).dives.map(d=>d.no);
  }
  return list;
}

export const bests = load;

// Returns the best before this run (null if never played) and keeps the higher score.
export function recordDive(no, runId, score) {
  const all = load(), entry = all[no] || { best: 0, runs: [] };
  const previous = entry.runs.filter(r => r !== runId).length ? entry.best : null;
  if (!entry.runs.includes(runId)) entry.runs = [...entry.runs, runId].slice(-20);
  entry.best = Math.max(entry.best || 0, score);
  all[no] = entry; save(all);
  return previous;
}

const firstUncharted = (nos, b) => nos.find(n => !b[n]);
export async function nextDive(after) {
  const nos = await dives(), b = load();
  if (after) { const later = nos.find(n => n > after); if (later) return later; }
  return firstUncharted(nos, b) ?? nos[0] ?? 1;
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function openDiveLog(onPick, current) {
  let dialog = document.getElementById('dive-log');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'dive-log'; dialog.className = 'panel dive-log';
    dialog.setAttribute('aria-labelledby', 'dive-log-title');
    document.body.append(dialog);
    dialog.addEventListener('click', e => {
      if (e.target === dialog || e.target.closest('[data-close]')) return dialog.close();
      const filter = e.target.closest('[data-filter]');
      if (filter) {
        dialog.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === filter)));
        const f = filter.dataset.filter;
        for (const c of dialog.querySelectorAll('.dive-cell')) c.hidden = f === 'uncharted' ? c.dataset.best !== '' : f === 'low' ? !(c.dataset.best !== '' && Number(c.dataset.best) < 250) : false;
        return;
      }
      const cell = e.target.closest('[data-dive]');
      if (cell) { dialog.close(); onPick(Number(cell.dataset.dive)); }
    });
  }
  let nos;
  try { nos = await dives(); } catch (e) { nos = []; }
  const b = load(), charted = nos.filter(n => b[n]).length, next = current ? null : firstUncharted(nos, b);
  dialog.innerHTML = `<button class="close" data-close aria-label="Close dive log">×</button>
<p class="eyebrow">DIVE LOG</p><p class="panel-title" id="dive-log-title" role="heading" aria-level="2">Krillion ${esc(seriesName)}</p>
<div class="dive-progress"><span>${charted} / ${nos.length} CHARTED · REPLAYS KEEP YOUR BEST</span><i style="--done:${nos.length ? charted / nos.length : 0}"></i></div>
<div class="dive-filters" role="group" aria-label="Show dives">${[['all', 'All'], ['uncharted', 'Uncharted'], ['low', 'Below 250']].map(([f, l], i) => `<button type="button" data-filter="${f}" aria-pressed="${i === 0}">${l}</button>`).join('')}</div>
${nos.length ? `<div class="dive-grid">${nos.map((n, i) => {
    const best = b[n]?.best, played = best !== undefined, tier = played ? bandFor(best).tier : null;
    const label = played ? `Dive ${diveNo(n)}, best ${best}` : n === next ? `Dive ${diveNo(n)}, up next` : `Dive ${diveNo(n)}, not charted yet`;
    return `<button data-best="${played ? best : ''}" class="dive-cell${played ? ' played' : ''}${n === next || n === current ? ' now' : ''}" data-dive="${n}" style="--i:${i}${tier ? `;--tier-color:${TIERS[tier].color}` : ''}" aria-label="${esc(label)}">${played ? `${tierImage(tier, 'dive-icon')}<small>#${diveNo(n)} · ${best}</small>` : `<strong>${diveNo(n)}</strong><small>${n === next ? 'NOW' : '···'}</small>`}</button>`;
  }).join('')}</div>` : '<p class="muted">The dive list is unavailable right now.</p>'}
<p class="muted dive-note">Every dive is free. New dives surface as the question bank grows.</p>`;
  if (!dialog.open) dialog.showModal();
}

// /krillion-unlimited start card: next dive, charted count and one cell per dive. Returns the next dive number.
export async function renderEndlessCard(onPick) {
  const card = document.getElementById('endless-card');
  if (!card) return null;
  let nos;
  try { nos = await dives(); } catch { card.querySelector('#endless-charted').textContent = 'Dive list unavailable right now.'; return null; }
  if(!nos.length){card.querySelector('#endless-next').textContent='NO CAPTURED DIVES';card.querySelector('#endless-charted').textContent='The public source did not expose any playable dives in this pack.';document.getElementById('start-btn').disabled=true;return null;}
  const b = load(), next = firstUncharted(nos, b) ?? nos[0], charted = nos.filter(n => b[n]).length;
  card.querySelector('#endless-next').textContent = `${seriesName.toUpperCase()} DIVE #${diveNo(next)}`;
  card.querySelector('#endless-charted').textContent = charted ? `${charted} / ${nos.length} CHARTED` : `${nos.length} DIVES · START AT #${diveNo(next)}`;
  const row = card.querySelector('#endless-row');
  row.innerHTML = nos.map((n, i) => {
    const best = b[n]?.best, played = best !== undefined, tier = played ? bandFor(best).tier : null;
    return `<button type="button" class="endless-cell${played ? ' played' : ''}${n === next ? ' now' : ''}" data-pick="${n}" style="--i:${i}${tier ? `;--tier-color:${TIERS[tier].color}` : ''}" aria-label="${played ? `Dive ${diveNo(n)}, best ${best}` : n === next ? `Dive ${diveNo(n)}, up next` : `Dive ${diveNo(n)}`}">${played ? tierImage(tier, 'endless-icon') : `<strong>${diveNo(n)}</strong>`}<small>${played ? best : n === next ? 'NOW' : '···'}</small></button>`;
  }).join('');
  row.onclick = e => { const c = e.target.closest('[data-pick]'); if (c) onPick(Number(c.dataset.pick)); };
  return next;
}
