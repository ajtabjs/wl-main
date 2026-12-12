// Ranks markup shared by the server (/ranks pages are rendered with real standings, so the
// board is in the HTML for crawlers) and the browser (period switches and name changes).
import { STUDY_BUDDIES } from './study-rules.mjs';
import { icon } from './icons.mjs';
import { PACKS, PACK_IDS } from './packs-meta.mjs';

export const RANK_PATHS = { daily: './ranks.html', study: './ranks.html?board=study', multiplayer: './ranks-multiplayer.html', ...Object.fromEntries(PACK_IDS.map(k => [k, PACKS[k].ranks])) };
// Theme boards have no periods: their scope is every dive ('all') or one dive ('d2' = dive #2).
export const isTheme = board => PACK_IDS.includes(board);
export const themeScope = v => /^d[1-9]\d{0,2}$/.test(v || '') ? v : 'all';
export const RANK_BOARDS = Object.keys(RANK_PATHS);
export const RANK_PERIODS = ['today', 'week', 'all'];
export const boardForPath = path => RANK_BOARDS.find(b => RANK_PATHS[b] === path.replace(/\/$/, '')) || null;
export const rankHref = (board, period = 'today') => RANK_PATHS[board] + (isTheme(board) ? (period.startsWith('d') ? '?dive=' + period.slice(1) : '') : period === 'today' ? '' : (RANK_PATHS[board].includes('?') ? '&period=' : '?period=') + period);

const BUDDY_SRC = Object.fromEntries([...STUDY_BUDDIES.map(b => [b.id, b.src]), ['krill', './assets/krill.svg'], ['schooler', './assets/schooler.svg'], ['rare', './assets/rare.svg'], ['deepcut', './assets/deepcut.svg'], ['evil', './assets/evil.svg']]);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const buddySrc = id => BUDDY_SRC[id] || './assets/buddy-shrimp.svg';
const buddy = id => `<img src="${buddySrc(id)}" alt="" width="28" height="28">`;
const SHARE_ICON = '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"><path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8"/></svg>';
const fmt = v => Number(v || 0).toLocaleString('en-US');

const TABS = [['daily', 'DAILY', `<img src="./assets/krill.svg" alt="" width="20" height="20">`], ['study', 'STUDY', `<img src="./assets/buddy-shrimp.svg" alt="" width="20" height="20">`], ['multiplayer', 'MULTI', icon('multiplayer')], [PACK_IDS[0], 'THEMES', `<img src="./assets/pxi-themes.svg" alt="" width="20" height="20">`]];
export const BOARD_TITLE = { daily: 'KRILLION LEADERBOARD', study: 'STUDY DIVE LEADERBOARD', multiplayer: 'MULTIPLAYER LEADERBOARD', ...Object.fromEntries(PACK_IDS.map(k => [k, 'KRILLION ' + PACKS[k].name.toUpperCase() + ' LEADERBOARD'])) };
const PERIOD_LABEL = { today: 'TODAY', week: 'THIS WEEK', all: 'ALL TIME' };
const EMPTY = {
  daily: 'No finished daily dives yet. Be the first on the board.',
  study: 'No Study Dive answers counted yet. Questions written from your notes count once a day each.',
  multiplayer: 'No Multiplayer points yet. Finish a match to get on the board.',
  theme: 'No first runs on this theme yet. Finish a dive to be the first on the board.',
};
function unitFor(board, period) { return board === 'study' ? 'right' : board === 'multiplayer' && period === 'all' ? 'rating' : 'pts'; }
function youHint(board, period, you) {
  if (isTheme(board) && !you) return period === 'all' ? `finish a ${PACKS[board].name} dive to rank` : `finish ${PACKS[board].name} #${period.slice(1)} to rank`;
  if (you) return you.hidden ? 'hidden from the board · only you see this' : you.aheadRank ? `${fmt(you.gap)} ${unitFor(board, period)} behind #${you.aheadRank}` : 'top of the board';
  if (board === 'study') return 'answer study questions to rank';
  if (board === 'multiplayer') return period === 'all' ? 'play a Rated match to rank' : 'finish a match to rank';
  return 'finish today’s dive to rank';
}
function periodNote(board, period) {
  if (isTheme(board)) return period === 'all' ? 'first runs on every dive, added up' : 'first runs only · replays never count';
  if (period === 'all') return board === 'multiplayer' ? 'rated matches only' : 'since the start';
  if (period === 'week') return board === 'multiplayer' ? 'since Monday' : 'last 7 days';
  return 'resets at midnight New York';
}

// Theme boards: one chip per theme, then ALL DIVES and one tab per dive (data.dives, else the page's count).
function themeNav(board, period, data) {
  const n = data?.dives || 0;
  return `<nav class="ranks-themes" aria-label="Theme">${PACK_IDS.map(k => `<a href="${RANK_PATHS[k]}" data-board="${k}" style="--accent:${PACKS[k].accent}"${k === board ? ' aria-current="page"' : ''}><img src="${PACKS[k].icon}" alt="" width="20" height="20">${PACKS[k].name.toUpperCase()}</a>`).join('')}</nav>
<nav class="ranks-periods" aria-label="Dive">${['all', ...Array.from({ length: n }, (_, i) => 'd' + (i + 1))].map(k => `<a href="${rankHref(board, k)}" data-period="${k}"${k === period ? ' aria-current="true"' : ''}>${k === 'all' ? 'ALL DIVES' : '#' + k.slice(1)}</a>`).join('')}</nav>`;
}

/** The inner board: tabs, periods, podium, list and the diver's own row. `data` null means loading. */
export function renderRanks({ board, period, data }) {
  const rows = data?.rows || [], podium = rows.slice(0, 3), rest = rows.slice(3), you = data?.you;
  return `<div class="ranks-inner">
<div class="ranks-top"><a class="square back" href="/" aria-label="Back to the dive">←</a><h1 class="ranks-title">${BOARD_TITLE[board]}</h1></div>
<nav class="ranks-tabs" aria-label="Leaderboards">${TABS.map(([k, l, art]) => `<a href="${RANK_PATHS[k]}" data-board="${k}"${k === board || (l === 'THEMES' && isTheme(board)) ? ' aria-current="page"' : ''}>${art}${l}</a>`).join('')}</nav>
${isTheme(board) ? themeNav(board, period, data) : `<nav class="ranks-periods" aria-label="Period">${RANK_PERIODS.map(k => `<a href="${rankHref(board, k)}" data-period="${k}"${k === period ? ' aria-current="true"' : ''}>${PERIOD_LABEL[k]}</a>`).join('')}</nav>`}
${!data ? '<p class="muted ranks-empty">Sounding the depths…</p>' : rows.length ? `<div class="podium" aria-label="Top three">${[podium[1], podium[0], podium[2]].map(p => p ? `<div class="pod p${p.rank}${p.you ? ' you' : ''}">${p.rank === 1 ? '<span class="crown" aria-hidden="true">★</span>' : ''}${buddy(p.buddy)}<span class="pod-name">${esc(p.name)}</span><span class="pod-val">${fmt(p.value)}</span><div class="pod-step"><span>${p.rank}</span></div></div>` : '<div class="pod empty"></div>').join('')}</div>
<ol class="rank-list" start="4">${rest.map(r => `<li class="${r.you ? 'you' : ''}"><span class="muted">${r.rank}</span>${buddy(r.buddy)}<span class="rk-name">${esc(r.name)}</span><span class="rk-val">${fmt(r.value)}</span></li>`).join('')}</ol>` : `<p class="muted ranks-empty">${esc(data.error || EMPTY[isTheme(board) ? 'theme' : board])}</p>`}
<div class="you-bar"><button class="you-row" data-rk="nick"><span class="you-rank">${you ? '#' + you.rank : '—'}</span>${buddy(data?.profile?.buddy)}<span class="you-name"><span>${esc(data?.profile?.name || 'You')} · you ✎</span><small class="muted">${youHint(board, period, you)}</small></span><span class="you-val">${you ? fmt(you.value) : ''}</span></button>${you && !you.hidden ? `<button class="rank-share" data-rk="share" aria-label="Share my rank">${SHARE_ICON}<span>SHARE</span></button>` : ''}</div>
<p class="muted ranks-rule">${esc(data?.rule || '')} · <span id="ranks-reset">${periodNote(board, period)}</span></p>
<p class="muted ranks-note">Only names, buddies and scores are public. Never your notes, questions or answers.</p></div>`;
}
