// Share cards: one 1080×1350 (4:5 feed) image per mode, drawn on a canvas so the
// player's own numbers, buddy and a UTM-tagged QR code land in the picture.
// Pure drawing code: images, the QR matrix and the canvas factory are passed in,
// so tests can drive it with a recording context.

export const CARD_W = 1080, CARD_H = 1350, STORY_H = 1920;
const PAD = 72, INK = '#050a14', FOAM = '#e8f1ff', MUTED = '#9fb3d4', SOFT = '#c9d6ec';
const PINK = '#ff5d8f', GOLD = '#ffd166', CYAN = '#4de3ff', VIOLET = '#b9a2ff';
export const TIER_COLORS = { plankton: '#8fa3c4', tooclever: '#ff9f43', schooler: CYAN, rare: '#ff5252', deepcut: '#9d7bff', krillion: GOLD };
const TIER_TEXT = { plankton: '#a9bad6', tooclever: '#ffb066', schooler: CYAN, rare: '#ff7a7a', deepcut: VIOLET, krillion: GOLD };
export const TIER_ASSET = { plankton: 'plankton', tooclever: 'tooclever', schooler: 'schooler', rare: 'rare', deepcut: 'deepcut', krillion: 'krill-gold' };

export const MODE_STYLE = {
  daily: { accent: GOLD, shadow: PINK, bg: ['#0b2a4a', '#071629', '#050a14'] },
  practice: { accent: CYAN, shadow: '#9d7bff', bg: ['#082b40', '#06172a', '#050a14'] },
  study: { accent: VIOLET, shadow: PINK, bg: ['#1b1745', '#0d1030', '#050a14'] },
  multiplayer: { accent: PINK, shadow: GOLD, bg: ['#3a0f39', '#160d2c', '#050a14'] },
  rank: { accent: GOLD, shadow: PINK, bg: ['#0b2a4a', '#071629', '#050a14'], bubbles: false },
  // Themed packs: the theme's own accent (public/packs-meta.mjs) on a tinted sea.
  'theme-geography': { accent: CYAN, shadow: PINK, bg: ['#06304a', '#061a2c', '#050a14'] },
  'theme-sports': { accent: GOLD, shadow: PINK, bg: ['#2e2610', '#121a24', '#050a14'] },
  'rank-geography': { accent: CYAN, shadow: PINK, bg: ['#06304a', '#061a2c', '#050a14'], bubbles: false },
  'rank-sports': { accent: GOLD, shadow: PINK, bg: ['#2e2610', '#121a24', '#050a14'], bubbles: false },
  'theme-nba': { accent: '#ff9a3c', shadow: CYAN, bg: ['#3a1e0a', '#1a1410', '#050a14'] },
  'theme-pokemon': { accent: PINK, shadow: CYAN, bg: ['#3a0f2a', '#1a0d22', '#050a14'] },
  'theme-movies': { accent: VIOLET, shadow: GOLD, bg: ['#231a45', '#120f2a', '#050a14'] },
  'theme-soccer': { accent: '#7ee787', shadow: PINK, bg: ['#0f3320', '#0c1a16', '#050a14'] },
  'theme-nfl': { accent: '#c58b5a', shadow: CYAN, bg: ['#33200f', '#1a1410', '#050a14'] },
  'theme-history': { accent: '#e8c27a', shadow: PINK, bg: ['#33260f', '#1a1610', '#050a14'] },
  'theme-music': { accent: '#5ee0c8', shadow: PINK, bg: ['#0f3330', '#0c1a1c', '#050a14'] },
  'rank-history': { accent: '#e8c27a', shadow: PINK, bg: ['#33260f', '#1a1610', '#050a14'], bubbles: false },
  'rank-music': { accent: '#5ee0c8', shadow: PINK, bg: ['#0f3330', '#0c1a1c', '#050a14'], bubbles: false },
  'theme-games': { accent: '#9be564', shadow: PINK, bg: ['#1a3310', '#10190c', '#050a14'] },
  'theme-space': { accent: '#8fb8ff', shadow: GOLD, bg: ['#141f45', '#0c1228', '#050a14'] },
  'theme-anime': { accent: '#ff7ab6', shadow: CYAN, bg: ['#3a1030', '#1c0c1e', '#050a14'] },
  'rank-games': { accent: '#9be564', shadow: PINK, bg: ['#1a3310', '#10190c', '#050a14'], bubbles: false },
  'rank-space': { accent: '#8fb8ff', shadow: GOLD, bg: ['#141f45', '#0c1228', '#050a14'], bubbles: false },
  'rank-anime': { accent: '#ff7ab6', shadow: CYAN, bg: ['#3a1030', '#1c0c1e', '#050a14'], bubbles: false },
  'rank-soccer': { accent: '#7ee787', shadow: PINK, bg: ['#0f3320', '#0c1a16', '#050a14'], bubbles: false },
  'rank-nfl': { accent: '#c58b5a', shadow: CYAN, bg: ['#33200f', '#1a1410', '#050a14'], bubbles: false },
  'rank-nba': { accent: '#ff9a3c', shadow: CYAN, bg: ['#3a1e0a', '#1a1410', '#050a14'], bubbles: false },
  'rank-pokemon': { accent: PINK, shadow: CYAN, bg: ['#3a0f2a', '#1a0d22', '#050a14'], bubbles: false },
  'rank-movies': { accent: VIOLET, shadow: GOLD, bg: ['#231a45', '#120f2a', '#050a14'], bubbles: false },
};

const FONT = 'VT323, ui-monospace, monospace';
const num = n => Math.round(n || 0).toLocaleString('en-US');

function font(ctx, size, spacing = 0) {
  ctx.font = `${size}px ${FONT}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
}
// Draws text at (x, baseline y); shrinks it until it fits maxW. Returns the drawn width.
function text(ctx, value, x, y, { size = 40, color = FOAM, align = 'left', maxW = 0, spacing = 0, shadow = null } = {}) {
  let s = size;
  font(ctx, s, spacing);
  while (maxW && s > 12 && ctx.measureText(value).width > maxW) { s -= 2; font(ctx, s, spacing); }
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  if (shadow) { ctx.fillStyle = shadow; ctx.fillText(value, x + Math.max(3, s / 40), y + Math.max(3, s / 40)); }
  ctx.fillStyle = color; ctx.fillText(value, x, y);
  return ctx.measureText(value).width;
}
// Greedy word wrap; returns lines, the last one ellipsised past maxLines.
export function wrap(ctx, value, maxW, maxLines) {
  const words = String(value).split(/\s+/).filter(Boolean), lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (ctx.measureText(next).width <= maxW || !line) line = next; else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
  return lines;
}
function box(ctx, x, y, w, h, stroke, fill = null, line = 3) {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.strokeRect(x + line / 2, y + line / 2, w - line, h - line); }
}
function image(ctx, img, x, y, w, h) { if (img) { ctx.imageSmoothingEnabled = false; ctx.drawImage(img, x, y, w, h); } }

function background(ctx, style, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, style.bg[0]); g.addColorStop(0.48, style.bg[1]); g.addColorStop(1, style.bg[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, CARD_W, h);
  ctx.strokeStyle = 'rgba(232,241,255,.3)'; ctx.lineWidth = 3;
  if (style.bubbles !== false) for (const [x, y, s] of [[780, 176, 18], [836, 148, 10], [806, 236, 14]]) ctx.strokeRect(x, y, s, s);
}
function scanlines(ctx, h) { ctx.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < h; y += 5) ctx.fillRect(0, y, CARD_W, 2); }

function header(ctx, d, style, img) {
  image(ctx, img.logo, PAD, PAD - 4, 64, 64);
  text(ctx, 'PLAYKRILLION', PAD + 80, PAD + 44, { size: 44, spacing: 6 });
  font(ctx, 34, 3);
  const w = ctx.measureText(d.chip).width + 40, x = CARD_W - PAD - w;
  box(ctx, x, PAD - 2, w, 56, style.accent);
  text(ctx, d.chip, x + w / 2, PAD + 38, { size: 34, color: style.accent, align: 'center', spacing: 3 });
  if (img.theme) image(ctx, img.theme, x - 68, PAD - 2, 56, 56);
}

export function drawQr(ctx, qr, x, y, size) {
  ctx.fillStyle = '#f4f8ff'; ctx.fillRect(x, y, size, size);
  if (!qr) return;
  const n = qr.size, quiet = 3, cell = size / (n + quiet * 2);
  ctx.fillStyle = INK;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(Math.floor(x + (c + quiet) * cell), Math.floor(y + (r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
}

function footer(ctx, d, style, img, qr) {
  const top = CARD_H - PAD - 250;
  ctx.strokeStyle = 'rgba(232,241,255,.25)'; ctx.lineWidth = 3; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(PAD, top); ctx.lineTo(CARD_W - PAD, top); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, d.cta, PAD, top + 66, { size: 42, maxW: 640 });
  box(ctx, PAD, top + 92, 84, 84, style.accent, 'rgba(232,241,255,.06)');
  image(ctx, img.buddy, PAD + 8, top + 100, 68, 68);
  text(ctx, d.buddyLabel || 'MY DIVE BUDDY', PAD + 104, top + 124, { size: 26, color: MUTED, spacing: 3 });
  text(ctx, d.buddyName || 'The Krill', PAD + 104, top + 164, { size: 40, maxW: 520 });
  image(ctx, img.logo, PAD, top + 200, 36, 36);
  text(ctx, 'playkrilliongame.com', PAD + 48, top + 232, { size: 40, spacing: 2 });
  const qx = CARD_W - PAD - 208, qy = top + 22;
  drawQr(ctx, qr, qx, qy, 208);
  text(ctx, d.scan || 'SCAN TO DIVE ▲', qx + 104, qy + 246, { size: 26, color: style.accent, align: 'center', spacing: 3 });
}

function tile(ctx, x, y, w, h, tier, label, img) {
  const color = TIER_COLORS[tier] || '#43556b';
  box(ctx, x, y, w, h, color, tier === 'krillion' ? 'rgba(255,209,102,.12)' : null);
  const s = Math.min(72, w - 20);
  if (img) image(ctx, img, x + (w - s) / 2, y + 14, s, s);
  else text(ctx, '—', x + w / 2, y + 70, { size: 48, color: MUTED, align: 'center' });
  text(ctx, label, x + w / 2, y + h - 18, { size: 32, color: TIER_TEXT[tier] || MUTED, align: 'center' });
}
function stat(ctx, x, y, w, value, label, color, img = null) {
  box(ctx, x, y, w, 150, color);
  const vw = text(ctx, value, x + 24, y + 86, { size: 72, color, maxW: w - 48 - (img ? 64 : 0) });
  if (img) image(ctx, img, x + 34 + vw, y + 30, 56, 56);
  text(ctx, label, x + 24, y + 126, { size: 30, color: SOFT, maxW: w - 48 });
}

function bodyDaily(ctx, d, style, img) {
  text(ctx, d.kicker, PAD, 210, { size: 40, color: MUTED, spacing: 4 });
  text(ctx, `-${num(d.score * 10)}m`, PAD, 400, { size: 230, color: style.accent, shadow: style.shadow, maxW: 760 });
  font(ctx, 64); text(ctx, String(d.score), PAD, 478, { size: 64 });
  const sw = ctx.measureText(String(d.score) + ' ').width; text(ctx, './ 700', PAD + sw, 478, { size: 64, color: MUTED });
  box(ctx, PAD, 506, 760, 128, style.accent, 'rgba(255,209,102,.08)');
  text(ctx, d.band.name.toUpperCase(), PAD + 28, 562, { size: 52, color: style.accent, spacing: 3, maxW: 700 });
  text(ctx, d.band.text, PAD + 28, 608, { size: 36, color: SOFT, maxW: 700 });
  if (d.line) text(ctx, d.line, PAD, 700, { size: 40, maxW: CARD_W - PAD * 2 });
  // Depth gauge.
  const gx = 936, top = 180, bottom = 640, g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, CYAN); g.addColorStop(0.6, '#9d7bff'); g.addColorStop(1, GOLD);
  ctx.fillStyle = g; ctx.fillRect(gx, top, 10, bottom - top);
  const my = top + (bottom - top) * Math.min(1, d.score / 700);
  ctx.fillStyle = GOLD; ctx.fillRect(gx - 14, my - 5, 38, 10);
  text(ctx, '0m', gx + 24, top + 20, { size: 28, color: MUTED });
  text(ctx, '7000', gx + 24, bottom, { size: 28, color: MUTED });
  text(ctx, 'DIVE LOG · ' + d.results.length + ' ANSWERS', PAD, 770, { size: 30, color: MUTED, spacing: 4 });
  const n = Math.max(1, d.results.length), gap = 14, w = (CARD_W - PAD * 2 - gap * (n - 1)) / n;
  d.results.forEach((r, i) => tile(ctx, PAD + i * (w + gap), 792, w, 160, r.tier, String(r.score), img.tiers[r.tier]));
}

function bodyPractice(ctx, d, style, img) {
  text(ctx, d.kicker, PAD, 210, { size: 40, color: MUTED, spacing: 4 });
  const cw = text(ctx, String(d.count), PAD, 430, { size: 250, color: style.accent, shadow: style.shadow });
  text(ctx, d.count === 1 ? 'DIVE' : 'DIVES', PAD + cw + 28, 360, { size: 92 });
  text(ctx, d.sub, PAD + cw + 28, 420, { size: 44, color: MUTED, maxW: CARD_W - PAD * 2 - cw - 28 });
  text(ctx, 'SCORE PER DIVE', PAD, 500, { size: 30, color: MUTED, spacing: 3 });
  text(ctx, 'BEST ' + d.best + ' ▼', CARD_W - PAD, 500, { size: 30, color: GOLD, align: 'right', spacing: 3 });
  const scores = d.scores.slice(-20), top = 520, bottom = 790, n = Math.max(1, scores.length), gap = 12;
  const w = Math.min(84, (CARD_W - PAD * 2 - gap * (n - 1)) / n), max = Math.max(1, ...scores);
  let bestAt = scores.lastIndexOf(Math.max(...scores, 0));
  scores.forEach((s, i) => {
    const h = Math.max(6, (bottom - top) * s / max);
    ctx.fillStyle = i === bestAt ? GOLD : i === scores.length - 1 ? style.accent : `rgba(77,227,255,${0.35 + 0.5 * (i / n)})`;
    ctx.fillRect(PAD + i * (w + gap), bottom - h, w, h);
  });
  ctx.fillStyle = 'rgba(232,241,255,.35)'; ctx.fillRect(PAD, bottom, CARD_W - PAD * 2, 3);
  const sw = (CARD_W - PAD * 2 - 36) / 3;
  stat(ctx, PAD, 836, sw, num(d.answers), 'answers', style.accent);
  stat(ctx, PAD + sw + 18, 836, sw, num(d.deepCuts), 'deep cuts found', VIOLET, img.tiers.deepcut);
  stat(ctx, PAD + (sw + 18) * 2, 836, sw, num(d.depth) + 'm', 'total depth', GOLD);
}

function bodyStudy(ctx, d, style) {
  // Book cover.
  const bx = PAD, by = 196, bw = 310, bh = 410;
  ctx.fillStyle = 'rgba(157,123,255,.35)'; ctx.fillRect(bx + 14, by + 14, bw, bh);
  ctx.fillStyle = '#4a3a8f'; ctx.fillRect(bx, by, 34, bh);
  box(ctx, bx + 34, by, bw - 34, bh, '#8f78ff', '#2e2470');
  ctx.fillStyle = GOLD; ctx.fillRect(bx + 64, by + 40, 80, 4);
  font(ctx, 50);
  wrap(ctx, d.title.toUpperCase(), bw - 94, 5).forEach((l, i) => text(ctx, l, bx + 64, by + 100 + i * 48, { size: 50, color: '#f4efff' }));
  if (d.done) {
    ctx.save(); ctx.translate(bx + bw - 30, by + bh - 70); ctx.rotate(-0.21);
    font(ctx, 56, 6); const sw = ctx.measureText('FINISHED').width + 44;
    box(ctx, -sw / 2, -46, sw, 72, GOLD, 'rgba(5,10,20,.88)', 5);
    text(ctx, 'FINISHED', 0, 8, { size: 56, color: GOLD, align: 'center', spacing: 6 });
    ctx.restore();
  }
  const rx = 440, rw = CARD_W - PAD - rx;
  text(ctx, d.done ? 'I READ IT.' : 'ROUND ' + d.round + ' · STUDYING', rx, 300, { size: 40, color: MUTED, spacing: 4, maxW: rw });
  text(ctx, d.done ? 'THEN I' : `${d.pct}%`, rx, 410, { size: 108, color: style.accent, shadow: PINK, maxW: rw });
  text(ctx, d.done ? 'DOVE IT.' : 'MASTERED', rx, 510, { size: 108, color: style.accent, shadow: PINK, maxW: rw });
  font(ctx, 34);
  wrap(ctx, d.done ? `The whole deck, turned into ${d.total} questions — and I cleared every one.` : `${d.mastered} of ${d.total} questions down, straight from my own notes.`, rw, 3)
    .forEach((l, i) => text(ctx, l, rx, 566 + i * 38, { size: 34, color: SOFT }));
  text(ctx, 'QUESTIONS MASTERED', PAD, 696, { size: 32, color: MUTED, spacing: 3 });
  text(ctx, `${d.mastered} / ${d.total}`, CARD_W - PAD, 696, { size: 32, color: style.accent, align: 'right', spacing: 3 });
  box(ctx, PAD, 714, CARD_W - PAD * 2, 44, style.accent);
  const inner = CARD_W - PAD * 2 - 16, fillW = inner * (d.total ? d.mastered / d.total : 0);
  ctx.fillStyle = style.accent;
  for (let x = 0; x < fillW; x += 32) ctx.fillRect(PAD + 8 + x, 722, Math.min(26, fillW - x), 28);
  const sw = (CARD_W - PAD * 2 - 36) / 3;
  stat(ctx, PAD, 830, sw, `${d.correct}/${d.answered}`, 'right this round', style.accent);
  stat(ctx, PAD + sw + 18, 830, sw, String(d.round), d.round === 1 ? 'round played' : 'rounds played', CYAN);
  stat(ctx, PAD + (sw + 18) * 2, 830, sw, `-${num(d.score * 10)}m`, 'dive depth', GOLD);
}

function bodyMultiplayer(ctx, d, style, img) {
  text(ctx, d.kicker, PAD, 210, { size: 40, color: '#c9b2c8', spacing: 4 });
  const pw = text(ctx, '#' + d.place, PAD, 400, { size: 200, color: GOLD, shadow: style.accent });
  text(ctx, `of ${d.total} divers`, PAD + pw + 30, 330, { size: 52 });
  if (d.air !== null) {
    for (let i = 0; i < 3; i++) box(ctx, PAD + pw + 30 + i * 56, 352, 44, 44, CYAN, i < d.air ? CYAN : null, 4);
    text(ctx, `${d.air}/3 air`, PAD + pw + 30 + 180, 390, { size: 36, color: CYAN });
  }
  text(ctx, d.standingsLabel, PAD, 466, { size: 30, color: '#c9b2c8', spacing: 4 });
  d.rows.slice(0, 6).forEach((r, i) => {
    const y = 486 + i * 58, me = r.you;
    if (me) box(ctx, PAD, y, CARD_W - PAD * 2, 54, GOLD, 'rgba(255,209,102,.12)');
    text(ctx, String(r.place), PAD + 22, y + 40, { size: me ? 42 : 36, color: me ? GOLD : SOFT });
    text(ctx, me ? 'YOU' : r.name, PAD + 80, y + 40, { size: me ? 42 : 36, color: me ? FOAM : SOFT, maxW: 560 });
    text(ctx, r.status, CARD_W - PAD - 22, y + 40, { size: me ? 36 : 32, color: me ? CYAN : '#8296b6', align: 'right' });
  });
  if (d.best) {
    const y = 852;
    box(ctx, PAD, y, CARD_W - PAD * 2, 140, '#9d7bff');
    image(ctx, img.tiers[d.best.tier], PAD + 24, y + 34, 72, 72);
    text(ctx, d.best.label, PAD + 120, y + 52, { size: 28, color: '#c9b2c8', spacing: 3, maxW: 640 });
    text(ctx, d.best.answer, PAD + 120, y + 108, { size: 56, maxW: 560 });
    text(ctx, d.best.tierName.toUpperCase(), CARD_W - PAD - 26, y + 108, { size: 36, color: TIER_TEXT[d.best.tier] || VIOLET, align: 'right' });
  }
}

// Pixel crown (13×9 grid) for the diver who tops the board.
function crown(ctx, x, y, px) {
  const rows = ['1.....1.....1', '11...111...11', '111.11111.111', '1111111111111', '1111111111111', '1121112111211', '1111111111111', '.............', '1111111111111'];
  rows.forEach((row, r) => [...row].forEach((c, i) => { if (c === '.') return; ctx.fillStyle = c === '2' ? PINK : GOLD; ctx.fillRect(x + i * px, y + r * px, px, px); }));
}
// Spotlight cone falling on the top step.
function spotlight(ctx, color) {
  const g = ctx.createLinearGradient(0, 150, 0, 710);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(492, 150); ctx.lineTo(588, 150); ctx.lineTo(740, 710); ctx.lineTo(340, 710); ctx.fill();
  ctx.restore();
}

// Podium: #2 · #1 · #3 on stepped blocks under a spotlight, the diver's own place on a ticket below.
const STEP = { 1: { h: 240, size: 128, buddy: 116, label: 40 }, 2: { h: 170, size: 96, buddy: 104, label: 36 }, 3: { h: 120, size: 84, buddy: 96, label: 36 } };
function bodyRank(ctx, d, style, img) {
  spotlight(ctx, style.accent);
  text(ctx, d.kicker, CARD_W / 2, 186, { size: 40, color: MUTED, align: 'center', spacing: 8, maxW: CARD_W - PAD * 2 });
  const floor = 720, left = 120, gap = 18, cw = (CARD_W - left * 2 - gap * 2) / 3;
  [2, 1, 3].forEach((place, i) => {
    const r = d.podium?.[i], st = STEP[place], x = left + i * (cw + gap), cx = x + cw / 2, top = floor - st.h, first = place === 1;
    box(ctx, x, top, cw, st.h, first ? style.accent : '#2a4564', first ? '#1a2338' : '#101d33', 4);
    text(ctx, String(place), cx, top + st.h / 2 + st.size * 0.32, { size: st.size, color: first ? style.accent : MUTED, align: 'center' });
    if (!r) { text(ctx, '—', cx, top - 30, { size: 48, color: MUTED, align: 'center' }); return; }
    const hl = r.you ? style.accent : null;
    text(ctx, r.value, cx, top - 16, { size: st.label, color: CYAN, align: 'center' });
    text(ctx, r.you ? 'YOU' : r.name, cx, top - 16 - st.label - 6, { size: st.label, color: hl || (first ? FOAM : SOFT), align: 'center', maxW: cw - 8 });
    const by = top - 16 - st.label * 2 - 18 - st.buddy;
    image(ctx, img.bySrc?.[r.buddySrc], cx - st.buddy / 2, by, st.buddy, st.buddy);
    if (first) crown(ctx, cx - 26, by - 42, 4);
  });
  ctx.fillStyle = '#2a4564'; ctx.fillRect(PAD, floor, CARD_W - PAD * 2, 6);
  // The diver's ticket.
  const ty = 766, th = 220, tw = CARD_W - PAD * 2;
  ctx.fillStyle = PINK; ctx.fillRect(PAD - 10, ty + 10, tw, th);
  box(ctx, PAD, ty, tw, th, style.accent, '#1c2131', 5);
  ctx.fillStyle = 'rgba(255,209,102,.12)'; ctx.fillRect(PAD + 5, ty + 5, tw - 10, th - 10);
  image(ctx, img.buddy, PAD + 40, ty + 50, 120, 120);
  const rx = CARD_W - PAD - 40;
  text(ctx, d.of, rx, ty + 82, { size: 44, align: 'right', maxW: 380 });
  let y = ty + 92;
  if (d.top) {
    font(ctx, 44, 4); const pw = ctx.measureText(d.top).width + 32;
    ctx.fillStyle = style.accent; ctx.fillRect(rx - pw, y, pw, 52);
    text(ctx, d.top, rx - 16, y + 40, { size: 44, color: INK, align: 'right', spacing: 4 });
    y += 52;
  }
  text(ctx, d.detail, rx, y + 46, { size: 34, color: CYAN, align: 'right', maxW: 380 });
  const lx = PAD + 196, room = rx - 400 - lx;
  text(ctx, d.ticket, lx, ty + 64, { size: 34, color: SOFT, spacing: 4, maxW: room + 120 });
  text(ctx, '#' + num(d.rank), lx, ty + 190, { size: 170, color: style.accent, maxW: room });
}

const BODIES = { daily: bodyDaily, practice: bodyPractice, study: bodyStudy, multiplayer: bodyMultiplayer, rank: bodyRank };

// Draws the card onto ctx (already sized CARD_W × h). format 'story' adds headroom above and below.
export function drawCard(ctx, d, { img = {}, qr = null, format = 'feed' } = {}) {
  const style = MODE_STYLE[d.style || d.mode], h = format === 'story' ? STORY_H : CARD_H;
  background(ctx, style, h);
  ctx.save();
  if (format === 'story') ctx.translate(0, (STORY_H - CARD_H) / 2);
  header(ctx, d, style, img);
  BODIES[d.mode](ctx, d, style, { tiers: {}, ...img });
  footer(ctx, d, style, img, qr);
  ctx.restore();
  scanlines(ctx, h);
}
