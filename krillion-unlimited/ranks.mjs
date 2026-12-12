// Ranks: daily dive, Study Dive and Multiplayer leaderboards on their own pages.
import { track } from './analytics.mjs';
import {pageUrl,navigate} from './navigation.mjs';
import {ranksApi as get} from './offline-ranks.mjs';
import { renderRanks, rankHref, esc, buddySrc } from './ranks-view.mjs';

const SUGGEST = ['kelp_scholar', 'quiet_squid', 'reef_rider', 'deep_note', 'tide_reader', 'brine_brain', 'coral_crammer', 'sonar_sage', 'abyss_ace', 'pearl_diver', 'trench_owl', 'plankton_pro'];
// The board itself lives on /ranks, /ranks/study-dive and /ranks/multiplayer; elsewhere this
// module only links there and answers "what is my rank today" for results screens.
const panel = document.getElementById('ranks-panel');
let board = new URLSearchParams(location.search).get('board') || panel?.dataset.board || 'daily', period = new URLSearchParams(location.search).get('period') || panel?.dataset.period || 'today', data = null, countdown = null;
try { data = JSON.parse(document.getElementById('ranks-data')?.textContent || 'null'); } catch { data = null; }
let nick = null;
if (panel) { nick = document.createElement('dialog'); nick.id = 'nickname-dialog'; nick.className = 'panel nick-dialog'; document.body.append(nick); }

function render() {
  panel.innerHTML = renderRanks({ board, period, data });
  tickReset();
}
function tickReset() {
  clearInterval(countdown);
  if (period !== 'today' || !data?.resetsAt) return;
  const el = () => document.getElementById('ranks-reset');
  const step = () => { const d = Math.max(0, (data.resetsAt - Date.now()) / 1000); if (el()) el().textContent = `resets at midnight New York · ${Math.floor(d / 3600)}h ${Math.floor(d % 3600 / 60)}m`; };
  step(); countdown = setInterval(step, 30000);
}
async function load() {
  data = null; render();
  try { data = await get(`ranks?board=${board}&period=${period}`); } catch (e) { data = { rows: [], error: e.message }; }
  render();
}
function openNick() {
  const p = data?.profile || {};
  const pick = () => SUGGEST[Math.floor(Math.random() * SUGGEST.length)];
  nick.innerHTML = `<button class="close" data-close aria-label="Close">×</button><p class="eyebrow">YOUR DIVER NAME</p><p class="panel-title" role="heading" aria-level="2">Shows on the ranks</p>
<label class="sr-only" for="nick-input">Diver name</label><input id="nick-input" class="nick-input" maxlength="16" value="${esc(p.nickname || '')}" placeholder="reef_rider" autocomplete="off">
<p class="muted nick-help" id="nick-help">Choose a name for your local scores</p>
<div class="nick-chips">${[pick(), pick()].map(s => `<button class="chip" data-suggest="${s}">${s}</button>`).join('')}<button class="chip" data-suggest="">↻ another</button></div>
<label class="nick-show"><input type="checkbox" id="nick-show" ${p.hidden ? '' : 'checked'}> Show me on the ranks</label>
<p class="muted">Your name, buddy and score stay in this browser.</p>
<div class="nick-actions"><button class="quiet" data-close>STAY “${esc(p.anonymous || !p.name ? p.name || 'Diver' : p.name)}”</button><button class="begin-btn" data-rk="save">SAVE ✓</button></div>`;
  nick.showModal();
}
panel?.addEventListener('click', e => {
  const a = e.target.closest('a[data-period]');
  if (a && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    if (a.dataset.period === period) return;
    period = a.dataset.period; history.replaceState(null, '', pageUrl(rankHref(board, period))); track('Ranks Period', { board, period }); void load(); return;
  }
  if (e.target.closest('[data-rk="nick"]')) openNick();
  if (e.target.closest('[data-rk="share"]')) void shareRank();
});
// The rank card is drawn by the same share system as the end-of-dive cards; loaded on first tap.
async function shareRank() {
  if (!data?.you || data.you.hidden) return;
  const { openShare, rankShare, setShareTracker } = await import('./share.mjs');
  setShareTracker(track);
  await openShare({ title: 'SHARE YOUR RANK', from: 'ranks', ...rankShare({ board, period, data, buddySrc }) });
}
nick?.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.close !== undefined) nick.close();
  if (b.dataset.suggest !== undefined) { document.getElementById('nick-input').value = b.dataset.suggest || SUGGEST[Math.floor(Math.random() * SUGGEST.length)]; }
  if (b.dataset.rk === 'save') {
    try { await get('profile', { nickname: document.getElementById('nick-input').value, hidden: !document.getElementById('nick-show').checked }); nick.close(); track('Nickname Saved'); void load(); }
    catch (err) { document.getElementById('nick-help').textContent = err.message; document.getElementById('nick-help').classList.add('error'); }
  }
});
// Buttons that still say data-open-ranks (results screens) go to the board's own page.
document.addEventListener('click', e => { const o = e.target.closest('[data-open-ranks]'); if (o && !o.href) { e.preventDefault(); navigate(rankHref(o.dataset.openRanks || 'daily')); } });
if (panel) { track('Ranks Opened', { board, period }); void load(); }
export async function myRank(which) { return get(`ranks?board=${which}&period=today`); }
