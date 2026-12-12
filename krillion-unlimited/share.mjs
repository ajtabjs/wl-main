// Share flow for every mode: card data, share text, UTM links, and the panel that
// shows the card and hands it to the phone's share sheet, the clipboard, a download
// or a network's post page. The pure helpers at the top run in node tests too.
import { CARD_W, CARD_H, STORY_H, TIER_ASSET, MODE_STYLE, drawCard } from './share-card.mjs';
import { PACKS, PACK_IDS } from './packs-meta.mjs';

export const SITE = '';
export const MODE_PATH = { daily: './', practice: './unlimited.html', study: './study.html', multiplayer: './krillion-multiplayer.html', ranks: './ranks.html', 'ranks-study': './ranks/study-dive', 'ranks-multiplayer': './ranks-multiplayer.html' };
const THEME_EMOJI = { geography: '🌍', sports: '🏆', nba: '🏀', pokemon: '⚡', movies: '🎬', soccer: '⚽', nfl: '🏈', history: '📜', music: '🎵', games: '🎮', space: '🪐', anime: '🌸' };
const EMOJI = { plankton: '🫧', tooclever: '🤡', schooler: '🐟', rare: '🦑', deepcut: '🏮', krillion: '🌟' };
const TIER_NAME = { plankton: 'Plankton', tooclever: 'Too Clever', schooler: 'Schooler', rare: 'Rare', deepcut: 'Deep Cut', krillion: 'One in a Krillion' };
const num = n => Math.round(n || 0).toLocaleString('en-US');
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

// utm_source says which surface carried the click: share_image (the QR on the card),
// share_text (the link inside shared/copied text) or the network a post button opened.
// A mode may also be a path ('./krillion-sports?dive=2'): theme cards link back to the exact dive.
export function shareUrl(mode, source) {
  const direct = mode.startsWith('./'), [path, query = ''] = direct ? mode.split('?') : [MODE_PATH[mode] || './'];
  const q = new URLSearchParams(query);
  for (const [k, v] of Object.entries({ utm_source: source, utm_medium: 'social', utm_campaign: 'share_card', utm_content: direct ? path.slice(1).replace(/\//g, '-') : mode })) q.set(k, v);
  return `${SITE}${path}?${q}`;
}

// A multiplayer room invite. utm_source names how it travelled: invite_link (Copy link),
// invite_share (the phone's share sheet) or invite_qr (the room's QR code). The origin is
// the page's own so preview and local rooms invite into themselves.
export function inviteUrl(code, source, origin = SITE) {
  const q = new URLSearchParams({ utm_source: source, utm_medium: 'social', utm_campaign: 'room_invite', utm_content: 'multiplayer' });
  return `${origin}${MODE_PATH.multiplayer}/${code}?${q}`;
}

// Brand marks for the post buttons, copied from simple-icons (CC0); tests/share.test.mjs keeps them in sync.
export const NETWORKS = [
  { id: 'x', name: 'X', color: '#ffffff', path: 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z' },
  { id: 'facebook', name: 'Facebook', color: '#0866FF', path: 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z' },
  { id: 'reddit', name: 'Reddit', color: '#FF4500', path: 'M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z' },
  { id: 'whatsapp', name: 'WhatsApp', color: '#25D366', path: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z' },
];

// Where each post button goes. Facebook and Reddit only take a link; X and WhatsApp take text too.
export function postUrl(network, mode, message) { return shareUrl(mode, network); }// ---------- card data + text, one builder per mode ----------
export function dailyShare({ mode = 'daily', dayNumber, results, band, betterThan = null, population = 0, streak = 0, best = 0, buddy }) {
  const score = results.reduce((s, r) => s + r.score, 0);
  const line = betterThan !== null && population ? `Better than ${betterThan}% of today’s divers · streak ${streak}` : `streak ${streak} · best ${Math.max(best, score)}`;
  return {
    card: { mode: 'daily', urlMode: mode, chip: (mode === 'practice' ? 'PRACTICE DIVE' : 'DAILY DIVE') + ' #' + dayNumber, kicker: mode === 'practice' ? 'THIS PRACTICE DIVE SANK TO' : 'TODAY I SANK TO', score, band, results, line, cta: 'Can you dive deeper?', buddyName: buddy.name, buddySrc: buddy.src },
    text: link => [`PlayKrillion ${mode === 'practice' ? 'practice ' : ''}#${dayNumber} 🦐`, `${score}/700 · ${num(score * 10)}m — ${band.name}`, results.map(r => EMOJI[r.tier] || '⬛').join(''),
      betterThan !== null && population ? `Better than ${betterThan}% of today’s divers. Beat me →` : 'Beat me →', link].filter(Boolean).join('\n'),
  };
}

// A practice session is every practice dive finished on the same day.
export function practiceSession(history, date) {
  const runs = Object.values(history || {}).filter(r => r.mode === 'practice' && r.date === date).sort((a, b) => (a.at || 0) - (b.at || 0));
  const scores = runs.map(r => r.score || 0), all = runs.flatMap(r => r.results || []);
  return { count: runs.length, scores, best: Math.max(0, ...scores), answers: all.filter(r => r.answer || r.tier).length, deepCuts: all.filter(r => r.tier === 'deepcut' || r.tier === 'krillion').length, depth: scores.reduce((s, n) => s + n, 0) * 10 };
}
export function practiceShare(session, buddy) {
  const s = session;
  return {
    card: { mode: 'practice', chip: 'PRACTICE ∞', kicker: s.count > 1 ? 'I COULDN’T STOP DIVING' : 'ONE MORE DIVE', count: s.count, sub: 'today', scores: s.scores, best: s.best, answers: s.answers, deepCuts: s.deepCuts, depth: s.depth, cta: 'How far down can you go?', buddyName: buddy.name, buddySrc: buddy.src },
    text: link => [`Went ${s.count} dive${s.count === 1 ? '' : 's'} deep on PlayKrillion ∞ 🦐`, `${s.answers} answers · ${s.deepCuts} Deep Cut${s.deepCuts === 1 ? '' : 's'} · best ${s.best}/700`, `${num(s.depth)}m total. How far down can you go?`, link].filter(Boolean).join('\n'),
  };
}

// A themed pack dive: the daily card's layout in the theme's colours, linking back to the same dive.
export function themeShare({ pack, diveNo, results, band, betterThan = null, population = 0, buddy }) {
  const p = PACKS[pack], score = results.reduce((s, r) => s + r.score, 0), chip = `${p.name.toUpperCase()} #${diveNo}`;
  const line = betterThan !== null && population ? `Better than ${betterThan}% of first runs on ${p.name} #${diveNo}` : `Krillion ${p.name} · first run`;
  return {
    card: { mode: 'daily', style: 'theme-' + pack, urlMode: `${p.path}?dive=${diveNo}`, chip, kicker: `KRILLION ${p.name.toUpperCase()} · I SANK TO`, themeIcon: p.icon, score, band, results, line, cta: 'Can you dive deeper?', buddyName: buddy.name, buddySrc: buddy.src, scan: 'SCAN TO PLAY THIS DIVE ▲' },
    text: link => [`PlayKrillion ${p.name} #${diveNo} ${THEME_EMOJI[pack] || '🦐'}`, `${score}/700 · ${num(score * 10)}m — ${band.name}`, results.map(r => EMOJI[r.tier] || '⬛').join(''),
      betterThan !== null && population ? `Better than ${betterThan}% of first runs. Beat me →` : 'Beat me →', link].filter(Boolean).join('\n'),
  };
}

export function studyShare({ title, mastered, total, round, correct, answered, score, buddy }) {
  const done = total > 0 && mastered >= total, pct = total ? Math.round(mastered / total * 100) : 0, name = String(title || 'My deck').trim().slice(0, 80);
  return {
    card: { mode: 'study', chip: 'STUDY DIVE', title: name, mastered, total, round, correct, answered, score, done, pct, cta: 'Turn your notes into a dive', buddyLabel: 'MY STUDY BUDDY', buddyName: buddy.name, buddySrc: buddy.src, scan: 'SCAN TO STUDY ▲' },
    text: link => [done ? `📘 Finished “${name}” — then dove it on PlayKrillion Study Dive.` : `📘 ${pct}% of “${name}” mastered on PlayKrillion Study Dive.`,
      `${mastered}/${total} questions mastered · ${correct}/${answered} right in round ${round}`, 'Turn your own notes into a dive →', link].filter(Boolean).join('\n'),
  };
}

export function multiplayerShare({ results, you, best, buddy, rated = false }) {
  const res = results || [], mine = res.find(p => p.sid === you), place = mine?.place || res.length, won = place === 1;
  const rows = res.slice(0, 6).map(p => ({ place: p.place, name: String(p.name || 'Diver').slice(0, 16), you: p.sid === you, status: p.outAt ? 'surfaced' : `${p.air ?? 0} air left` }));
  const myBest = best && best.sid === you ? best : null;
  const pick = myBest ? { tier: myBest.tier, answer: myBest.answer, tierName: TIER_NAME[myBest.tier] || '', label: 'MY RAREST ANSWER' } : best ? { tier: best.tier, answer: best.answer, tierName: TIER_NAME[best.tier] || '', label: 'BEST ANSWER OF THE MATCH' } : null;
  return {
    card: { mode: 'multiplayer', chip: `MULTIPLAYER · ${res.length} DIVERS`, kicker: won ? 'LAST DIVER STANDING' : `${ordinal(place).toUpperCase()} PLACE`, place, total: res.length, air: mine && !mine.outAt ? mine.air ?? null : null, standingsLabel: rated ? 'RATED MATCH' : 'FINAL STANDINGS', rows, best: pick, cta: won ? 'Think you can out-dive me?' : 'Come dive with me', buddyName: buddy.name, buddySrc: buddy.src, scan: 'SCAN TO PLAY ▲' },
    text: link => [won ? '🪼 Last diver standing on PlayKrillion Multiplayer.' : `🪼 ${ordinal(place)} of ${res.length} on PlayKrillion Multiplayer.`,
      won ? `Beat ${res.length - 1} diver${res.length === 2 ? '' : 's'} with ${mine?.air ?? 0}/3 air left.` : null,
      myBest ? `Rarest answer: ${myBest.answer} (${TIER_NAME[myBest.tier]})` : null, won ? 'Think you can out-dive me?' : 'Come dive with me →', link].filter(Boolean).join('\n'),
  };
}

// Leaderboard card: the diver's place on /ranks, /ranks/study-dive or /ranks/multiplayer.
const RANK_URL = { daily: 'ranks', study: 'ranks-study', multiplayer: 'ranks-multiplayer', ...Object.fromEntries(PACK_IDS.map(k => [k, PACKS[k].ranks])) };
const RANK_BOARD = { daily: 'KRILLION LEADERBOARD', study: 'STUDY DIVE LEADERBOARD', multiplayer: 'MULTIPLAYER LEADERBOARD', ...Object.fromEntries(PACK_IDS.map(k => [k, PACKS[k].name.toUpperCase() + ' LEADERBOARD'])) };
const RANK_PERIOD = { today: 'TODAY', week: 'THIS WEEK', all: 'ALL TIME' };
const rankUnit = (board, period) => board === 'study' ? 'right' : board === 'multiplayer' && period === 'all' ? 'rating' : 'pts';
/** Top-percent label, shown only when there is a crowd to be on top of. */
export const topPercent = (rank, total) => total >= 5 && rank <= total ? `TOP ${Math.max(1, Math.ceil(rank / total * 100))}%` : null;
/** The three podium places, #2 · #1 · #3 left to right as they stand; a missing place is null. */
export function rankPodium(rows) {
  const at = n => (rows || []).find(r => r.rank === n) || null;
  return [at(2), at(1), at(3)];
}
export function rankShare({ board, period, data, buddySrc = r => r }) {
  const you = data.you, unit = rankUnit(board, period), name = data.profile?.name || you.name || 'Diver';
  const theme = PACKS[board] || null;
  const top = topPercent(you.rank, data.total || 0), when = theme ? (period === 'all' ? 'ALL DIVES' : `${theme.name.toUpperCase()} #${period.slice(1)}`) : RANK_PERIOD[period] || 'TODAY';
  const me = { name, buddy: data.profile?.buddy || null };
  const podium = rankPodium(data.rows).map(r => r && { rank: r.rank, name: r.you ? name : r.name, value: num(r.value), you: !!r.you, buddySrc: buddySrc(r.you ? me.buddy : r.buddy) });
  const detail = [`${num(you.value)} ${unit}`, you.rank > 1 && you.aheadRank ? `${num(you.gap)} behind #${you.aheadRank}` : null].filter(Boolean).join(' · ');
  const ticket = you.rank === 1 ? 'THAT’S ME ON TOP' : you.rank <= 3 ? 'THAT’S ME UP THERE' : 'AND I’M';
  const of = data.total ? `of ${num(data.total)} diver${data.total === 1 ? '' : 's'}` : `on the board ${when.toLowerCase()}`;
  const title = theme ? `the Krillion ${theme.name} leaderboard${period === 'all' ? '' : ` (${theme.name} #${period.slice(1)})`}` : `${when === 'TODAY' ? 'today’s' : when === 'THIS WEEK' ? 'this week’s' : 'the all-time'} ${RANK_BOARD[board].toLowerCase().replace('krillion', 'Krillion').replace('study dive', 'Study Dive').replace('multiplayer', 'Multiplayer')}`;
  return {
    card: { mode: 'rank', ...(theme ? { style: 'rank-' + board, themeIcon: theme.icon } : {}), urlMode: theme && period !== 'all' ? `${theme.ranks}?dive=${period.slice(1)}` : RANK_URL[board], chip: `${when} · RANKS`, kicker: theme ? RANK_BOARD[board] : `${when === 'TODAY' ? 'TODAY’S' : when} ${RANK_BOARD[board]}`, rank: you.rank, of, top, value: `${num(you.value)} ${unit}`, detail, ticket, podium,
      images: [...new Set(podium.filter(Boolean).map(r => r.buddySrc))], cta: you.rank === 1 ? 'Think you can knock me off?' : 'Can you out-rank me?', buddyLabel: 'MY DIVER NAME', buddyName: name, buddySrc: buddySrc(me.buddy), scan: 'SCAN TO CLIMB ▲' },
    text: link => [`🏆 #${you.rank}${data.total ? ' of ' + num(data.total) : ''} on ${title}`, `${num(you.value)} ${unit}${top ? ' · ' + top.toLowerCase() : ''}`, you.rank === 1 ? 'Top of the board. Come take it →' : 'Can you out-rank me? →', link].filter(Boolean).join('\n'),
  };
}

// ---------- browser side ----------
const images = new Map();
function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (!images.has(src)) images.set(src, new Promise(resolve => { const i = new Image(); i.crossOrigin='anonymous'; i.onload = () => resolve(i); i.onerror = () => resolve(null); i.src = src; }));
  return images.get(src);
}
async function qrFor(url) {
  try { const { qrcode } = await import('./vendor/qrcode.mjs'); const q = qrcode(0, 'M'); q.addData(url); q.make(); return { size: q.getModuleCount(), isDark: (r, c) => q.isDark(r, c) }; } catch { return null; }
}
export async function renderCard(card, format = 'feed') {
  await Promise.all([document.fonts?.load('40px VT323'), document.fonts?.ready].filter(Boolean)).catch(() => {});
  const tiers = Object.fromEntries(await Promise.all(Object.entries(TIER_ASSET).map(async ([t, a]) => [t, await loadImage(`./assets/${a}.svg`)])));
  const [logo, buddy, qr, theme] = await Promise.all([loadImage('./assets/logo.svg'), loadImage(card.buddySrc), qrFor(shareUrl(card.urlMode || card.mode, 'share_image')), loadImage(card.themeIcon)]);
  const bySrc = Object.fromEntries(await Promise.all((card.images || []).map(async src => [src, await loadImage(src)])));
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W; canvas.height = format === 'story' ? STORY_H : CARD_H;
  drawCard(canvas.getContext('2d'), card, { img: { logo, buddy, tiers, bySrc, theme }, qr, format });
  return canvas;
}
const toBlob = canvas => new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not draw the card')), 'image/png'));

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (d, color, size = 20) => `<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}"><path fill="${color}" d="${d}"/></svg>`;
const ICON = {
  share: '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"><path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8"/></svg>',
  download: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg>',
  copy: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><path d="M8 8h12v12H8zM4 16V4h12"/></svg>',
  image: '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><path d="M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4"/></svg>',
  close: '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"><path d="M5 5l14 14M19 5L5 19"/></svg>',
};
export const shareIcon = ICON.share;

let trackFn = () => {};
export function setShareTracker(fn) { trackFn = fn || (() => {}); }

// One panel instance per root element (the dialog, or the desktop dock on a results page).
class SharePanel {
  constructor(root, { inline = false } = {}) {
    this.root = root; this.inline = inline; this.format = 'feed'; this.withLink = true; this.version = 0;
    root.addEventListener('click', e => this.onClick(e));
    root.addEventListener('change', e => { if (e.target.matches('[data-share-link]')) { this.withLink = e.target.checked; this.spec.onLinkChange?.(this.withLink); this.renderLinks(); } });
  }
  message(source) { return this.spec.text(this.withLink ? shareUrl(this.mode, source) : ''); }
  get mode() { return this.spec.card.urlMode || this.spec.card.mode; }
  set(spec) {
    this.spec = spec; this.withLink = spec.withLink ?? true;
    (this.root.closest('dialog, .share-dock') || this.root).style.setProperty('--share-accent', MODE_STYLE[spec.card.style || spec.card.mode].accent);
    const id = 'share-title-' + (this.inline ? 'dock' : 'dialog');
    const canShareFiles = !!(navigator.canShare && navigator.share);
    this.root.innerHTML = `<div class="share-head"><h2 id="${id}">${esc(spec.title || 'SHARE YOUR DIVE')}</h2>${this.inline ? '' : `<button type="button" class="share-x" data-share="close" aria-label="Close">${ICON.close}</button>`}</div>
<div class="share-body"><div class="share-preview-col"><div class="share-formats" role="group" aria-label="Image format"><button type="button" data-format="feed" aria-pressed="true">FEED 4:5</button><button type="button" data-format="story" aria-pressed="false">STORY 9:16</button></div>
<figure class="share-preview" data-format-view="feed"><img alt="Your share card" data-share-img><figcaption class="share-wait">Drawing your card…</figcaption></figure></div>
<div class="share-controls"><label class="share-check"><input type="checkbox" data-share-link ${this.withLink ? 'checked' : ''}> Include link in the text</label>
<button type="button" class="share-primary" data-share="${canShareFiles ? 'native' : 'download'}" disabled>${canShareFiles ? ICON.share + ' SHARE IMAGE + TEXT…' : ICON.download + ' DOWNLOAD PNG'}</button>
${canShareFiles ? '<p class="share-hint">Opens your phone’s share menu: Instagram, TikTok, Messages, WeChat…</p>' : ''}
<div class="share-grid">${canShareFiles ? `<button type="button" data-share="download">${ICON.download}<span>Save image</span></button>` : ''}${typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write ? `<button type="button" data-share="copy-image">${ICON.image}<span>Copy image</span></button>` : ''}<button type="button" data-share="copy-text">${ICON.copy}<span>Copy text</span></button></div>

<p class="share-status" role="status" aria-live="polite"></p></div></div>`;
    this.renderLinks();
    return this.draw();
  }
  renderLinks() { this.root.querySelectorAll('[data-network]').forEach(a => { a.href = postUrl(a.dataset.network, this.mode, this.spec.text('')); }); }
  async draw() {
    const v = ++this.version, img = this.root.querySelector('[data-share-img]'), wait = this.root.querySelector('.share-wait');
    this.root.querySelectorAll('[data-format]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.format === this.format)));
    this.root.querySelector('.share-preview').dataset.formatView = this.format;
    wait.hidden = false; this.blob = null;
    try {
      const blob = await toBlob(await renderCard(this.spec.card, this.format));
      if (v !== this.version) return;
      this.blob = blob; if (this.url) URL.revokeObjectURL(this.url);
      this.url = URL.createObjectURL(blob); img.src = this.url; wait.hidden = true;
      this.root.querySelector('.share-primary').disabled = false;
    } catch { wait.textContent = 'Could not draw the card — Copy text still works.'; }
  }
  status(text) { const s = this.root.querySelector('.share-status'); s.textContent = text; clearTimeout(this.statusTimer); this.statusTimer = setTimeout(() => { s.textContent = ''; }, 2600); }
  file() { return new File([this.blob], `playkrillion-${this.mode}-${this.format}.png`, { type: 'image/png' }); }
  sent(via) { trackFn('Share Sent', { mode: this.mode, via, format: this.format }); }
  async onClick(e) {
    const f = e.target.closest('[data-format]');
    if (f) { this.format = f.dataset.format; return this.draw(); }
    const n = e.target.closest('[data-network]');
    if (n) return this.sent(n.dataset.network);
    const b = e.target.closest('[data-share]');
    if (!b) return;
    const act = b.dataset.share;
    if (act === 'close') return this.root.closest('dialog')?.close();
    if (act === 'copy-text') {
      try { await navigator.clipboard.writeText(this.message('share_text')); this.status('Text copied.'); this.sent('copy_text'); } catch { this.status('Copy blocked — long-press the text below.'); this.root.querySelector('.share-status').textContent = this.message('share_text'); }
      return;
    }
    if (!this.blob) return this.status('Still drawing your card…');
    if (act === 'native') {
      const file = this.file(), data = { files: [file], text: this.message('share_text') };
      if (navigator.canShare?.(data)) { try { await navigator.share(data); this.sent('native'); } catch (err) { if (err?.name !== 'AbortError') this.status('Sharing failed — try Save image.'); } return; }
      return this.download();
    }
    if (act === 'download') return this.download();
    if (act === 'copy-image') {
      try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': this.blob })]); this.status('Image copied — paste it into your post.'); this.sent('copy_image'); } catch { this.status('This browser blocked image copy — use Download.'); }
    }
  }
  download() {
    const a = document.createElement('a'); a.href = this.url; a.download = this.file().name; document.body.append(a); a.click(); a.remove();
    this.status('Image saved.'); this.sent('download');
  }
}

let dialogPanel = null;
export function openShare(spec) {
  if (!dialogPanel) {
    const d = document.createElement('dialog');
    d.className = 'share-dialog'; d.setAttribute('aria-labelledby', 'share-title-dialog');
    d.innerHTML = '<div class="share-panel"></div>';
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    document.body.append(d);
    dialogPanel = new SharePanel(d.firstElementChild);
  }
  document.querySelectorAll('dialog[open]').forEach(x => x !== dialogPanel.root.parentElement && x.close());
  const d = dialogPanel.root.parentElement;
  dialogPanel.format = 'feed';
  const ready = dialogPanel.set(spec);
  if (!d.open) d.showModal();
  trackFn('Share Opened', { mode: dialogPanel.mode, from: spec.from || 'button' });
  return ready;
}
// The always-visible panel next to desktop results (CSS shows it on wide screens only).
export function mountShareDock(root, spec) { const p = new SharePanel(root, { inline: true }); void p.set(spec); return p; }

// Mobile: the sticky bar's share button only appears once the main Share button has scrolled away.
export function watchShareBar(scroller) {
  const cta = scroller.querySelector('.share-cta'), bar = scroller.querySelector('.share-bar');
  if (!cta || !bar || typeof IntersectionObserver === 'undefined') return;
  new IntersectionObserver(([entry]) => bar.classList.toggle('show', !entry.isIntersecting), { root: scroller }).observe(cta);
}
