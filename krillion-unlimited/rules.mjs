export const TIERS = {
  plankton: { name: 'Plankton', score: 10, emoji: '🫧', color: '#8fa3c4', blurb: 'The answer everyone blurts out.' },
  tooclever: { name: 'Too Clever', score: 15, emoji: '🤡', color: '#ff9f43', blurb: 'The obscure answer the whole school thought of.' },
  schooler: { name: 'Schooler', score: 30, emoji: '🐟', color: '#4de3ff', blurb: 'Solid — swims with the school.' },
  rare: { name: 'Rare', score: 60, emoji: '🦑', color: '#ff5252', blurb: 'An uncommon answer. Nice pull.' },
  deepcut: { name: 'Deep Cut', score: 85, emoji: '🏮', color: '#9d7bff', blurb: 'True obscurity. Few go this deep.' },
  krillion: { name: 'One in a Krillion', score: 100, emoji: '🌟', color: '#ffd166', blurb: 'The designated gem. Trench floor.' },
};
export const BANDS = [
  { min: 0, max: 150, tier: 'plankton', name: 'Plankton', text: 'Plenty of ocean left down there.' },
  { min: 151, max: 250, tier: 'schooler', name: 'Schooler', text: 'Swimming with the school.' },
  { min: 251, max: 350, tier: 'rare', name: 'Rare', text: 'Below the thermocline. Nice.' },
  { min: 351, max: 449, tier: 'deepcut', name: 'Deep cut', text: 'Seriously deep dive.' },
  { min: 450, max: 700, tier: 'krillion', name: 'One in a krillion', text: 'Trench dweller. Absurd.' },
];
export const ROUND_MS = 25000;
export const PREVIEW_MS = 3000;
export const ROUNDS = 7;
export const bandFor = score => [...BANDS].reverse().find(b => score >= b.min) || BANDS[0];
export const normalize = value => String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
export function etDate(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
}
export function resetAt(date) {
  const next = new Date(date + 'T12:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
  const day = next.toISOString().slice(0, 10);
  const probe = new Date(day + 'T04:00:00Z');
  return etDate(probe) === day ? probe.getTime() : Date.parse(day + 'T05:00:00Z');
}
export function distance(a, b, limit = Infinity) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) > limit) return limit + 1;
    row = next;
  }
  return row[b.length];
}
const COMMON_ALIASES = { __proto__: null, mashedpotatoes: ['mashed', 'mash'], frenchfries: ['fries'], bakedpotato: ['baked potato', 'jacket potato'] };
// Every spelling an answer is accepted under: the answer, its aliases and a few common short forms.
export const answerWords = a => [a.answer, ...(a.aliases || []), ...(COMMON_ALIASES[normalize(a.answer)] || [])];
// The same spelling without the little words a player tends to drop or swap: "death on nile"
// is Death on the Nile, "seven dials mystery" is The Seven Dials Mystery.
const SMALL_WORDS = new Set(['the', 'a', 'an', 'of']);
export const bareKey = value => normalize(String(value).normalize('NFKD').replace(/&/g, ' and ').split(/[^A-Za-z0-9\u00C0-\uFFFF]+/).filter(w => !SMALL_WORDS.has(w.toLowerCase())).join(' '));
export const answerEntries = answers => answers.flatMap(a => answerWords(a).map(word => ({ a, key: normalize(word), bare: bareKey(word), num: ordinal(word) })));
// A regnal or sequel number ("Henry VIII", "Rocky 2") is never a typo: "Charles III" must not
// fuzzy-match "Charles II". Only spellings that end in the same number (or none) may be fuzzy.
const ordinal = word => (/(?:^|[\s(])([IVXLC]+|\d+)\)?$/.exec(String(word).trim())?.[1] || '').toUpperCase();
// Exact normalized match first, then the single closest answer within a small edit distance.
export function matchEntries(input, entries) {
  const key = normalize(input);
  if (!key || key.length > 256) return null;
  const exact = entries.find(e => e.key === key);
  if (exact) return { ...exact.a, correction: key !== normalize(exact.a.answer) };
  const bare = bareKey(input), num = ordinal(input);
  if (bare.length >= 3) {
    const same = entries.filter(e => e.bare === bare && (e.num || '') === num);
    if (same.length && same.every(e => e.a.answer === same[0].a.answer)) return { ...same[0].a, correction: true };
  }
  // Stored answer shards (src/reference.mjs) keep only the joined key, so they have no bare key.
  // Long titles get one more typo: a 25-letter title typed in 25 seconds rarely comes out clean.
  const allowance = key.length < 4 ? 0 : key.length < 8 ? 1 : key.length < 15 ? 2 : 3;
  const candidates = [];
  for (const e of entries) if ((e.num || '') === num) {
    const d = Math.min(distance(key, e.key, allowance), bare.length >= 4 && e.bare?.length >= 4 ? distance(bare, e.bare, allowance) : Infinity);
    if (d <= allowance) candidates.push({ ...e, d });
  }
  candidates.sort((a, b) => a.d - b.d);
  if (candidates.length && (!candidates[1] || candidates[0].d < candidates[1].d || candidates[0].a.answer === candidates[1].a.answer)) return { ...candidates[0].a, correction: true };
  return null;
}
export const matchAnswer = (input, answers) => matchEntries(input, answerEntries(answers));
export function shareText(day, results) {
  const score = results.reduce((s, r) => s + r.score, 0);
  return `PlayKrillion #${day} 🦐\n${score}/700 · ${score * 10}m\n${results.map(r => TIERS[r.tier]?.emoji || '⬛').join('')}\n./index.html`;
}
