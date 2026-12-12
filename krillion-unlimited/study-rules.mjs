// Study Dive rules shared by the Worker and the browser.
export const LETTERS = ['A', 'B', 'C', 'D'];
export const STUDY_TIERS = ['plankton', 'schooler', 'rare', 'deepcut', 'krillion'];
export const STUDY_SCORE = { plankton: 10, schooler: 30, rare: 60, deepcut: 85, krillion: 100 };
export const ROUND_SIZE = 7;
export const RESURFACE = [2, 5];
export const MASTERY_STREAK = 2;
export const QUESTION_COUNTS = [10, 20, 30];
export const MAX_DECK_QUESTIONS = 300;
export const MIN_COUNTED_MS = 1000;

// Study buddies unlock by questions mastered across every deck on this browser.
export const STUDY_BUDDIES = [
  { id: 'shrimp', name: 'Shrimp', mastered: 0, src: './assets/buddy-shrimp.svg' },
  { id: 'crab', name: 'Crab', mastered: 0, src: './assets/buddy-crab.svg' },
  { id: 'jelly', name: 'Jelly', mastered: 10, src: './assets/buddy-jelly.svg' },
  { id: 'clown', name: 'Clownfish', mastered: 30, src: './assets/buddy-clown.svg' },
  { id: 'puffer', name: 'Puffer', mastered: 60, src: './assets/buddy-puffer.svg' },
  { id: 'seahorse', name: 'Seahorse', mastered: 100, src: './assets/buddy-seahorse.svg' },
  { id: 'turtle', name: 'Turtle', mastered: 200, src: './assets/buddy-turtle.svg' },
  { id: 'octopus', name: 'Octopus', mastered: 400, src: './assets/buddy-octopus.svg' },
];
export const nextBuddy = mastered => STUDY_BUDDIES.find(b => b.mastered > mastered) || null;

const clean = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const TIER_ALIASES = { easy: 'plankton', medium: 'schooler', hard: 'rare', harder: 'deepcut', hardest: 'krillion', gem: 'krillion', 'deep cut': 'deepcut', 'one in a krillion': 'krillion' };
export function tierOf(value) {
  const key = String(value ?? '').toLowerCase().trim();
  if (STUDY_TIERS.includes(key)) return key;
  return TIER_ALIASES[key] || 'schooler';
}

// Accepts the documented import shape plus common variants:
// [{"q":"…","options":["…","…","…","…"],"answer":"B"}]  or  {"title":"…","questions":[…]}
export function parseImport(input) {
  let data = input;
  if (typeof input === 'string') {
    try { data = JSON.parse(input); } catch { throw new Error('That file is not valid JSON.'); }
  }
  const list = Array.isArray(data) ? data : Array.isArray(data?.questions) ? data.questions : null;
  if (!list) throw new Error('Expected a list of questions, or {"questions": [...]}.');
  if (!list.length) throw new Error('The question list is empty.');
  if (list.length > MAX_DECK_QUESTIONS) throw new Error(`A deck holds at most ${MAX_DECK_QUESTIONS} questions.`);
  const questions = list.map((item, i) => {
    const where = `Question ${i + 1}`;
    if (!item || typeof item !== 'object') throw new Error(`${where} is not an object.`);
    const text = clean(item.q ?? item.question ?? item.text ?? item.prompt, 600);
    if (!text) throw new Error(`${where} has no question text.`);
    let options = item.options ?? item.choices;
    if (options && !Array.isArray(options) && typeof options === 'object') options = LETTERS.map(l => options[l] ?? options[l.toLowerCase()]);
    if (!Array.isArray(options) || options.length !== 4) throw new Error(`${where} needs exactly four options.`);
    options = options.map(o => clean(o, 240));
    if (options.some(o => !o)) throw new Error(`${where} has an empty option.`);
    if (new Set(options.map(o => o.toLowerCase())).size !== 4) throw new Error(`${where} repeats an option.`);
    const raw = item.answer ?? item.correct ?? item.answer_index;
    let answer = -1;
    if (Number.isInteger(raw) && raw >= 0 && raw <= 3) answer = raw;
    else if (typeof raw === 'string') {
      const key = raw.trim();
      if (/^[A-Da-d]$/.test(key)) answer = LETTERS.indexOf(key.toUpperCase());
      else answer = options.findIndex(o => o.toLowerCase() === key.toLowerCase());
    }
    if (answer < 0) throw new Error(`${where} needs an answer: A, B, C, D or the option text.`);
    return { text, options, answer, difficulty: tierOf(item.difficulty ?? item.tier), why_not: clean(item.why_not ?? item.explanation ?? item.why, 600) || null, quote: clean(item.quote ?? item.source, 600) || null };
  });
  const title = clean(Array.isArray(data) ? '' : data.title, 80);
  return { title, questions };
}

// Seven questions for the next round: resurfacing misses first, then new questions,
// then the least recently seen. At most one One in a Krillion question scores 100 per round.
export function pickRound(questions, roundNo, size = ROUND_SIZE) {
  const live = questions.filter(q => !q.deleted_at);
  const dueOf = q => { const d = JSON.parse(q.due || '[]'); return d.length ? Math.min(...d) : Infinity; };
  const order = [
    ...live.filter(q => dueOf(q) <= roundNo).sort((a, b) => dueOf(a) - dueOf(b) || a.position - b.position),
    ...live.filter(q => !q.seen).sort((a, b) => a.position - b.position),
    ...live.filter(q => q.seen && !q.mastered).sort((a, b) => a.last_round - b.last_round || a.position - b.position),
    ...live.filter(q => q.mastered).sort((a, b) => a.last_round - b.last_round || a.position - b.position),
  ];
  const picked = [...new Map(order.map(q => [q.id, q])).values()].slice(0, size);
  const rank = t => STUDY_TIERS.indexOf(t);
  picked.sort((a, b) => rank(a.difficulty) - rank(b.difficulty) || a.position - b.position);
  let gem = false;
  return picked.map(q => {
    let tier = q.difficulty;
    if (tier === 'krillion') { if (gem) tier = 'deepcut'; gem = true; }
    return { id: q.id, tier };
  });
}

// Spread correct answers evenly over A–D and shuffle each question's options to match.
export function balanceAnswers(questions, random = Math.random) {
  const slots = questions.map((_, i) => i % 4);
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
  return questions.map((q, i) => {
    const wrong = q.options.filter((_, k) => k !== q.answer);
    for (let k = wrong.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [wrong[k], wrong[j]] = [wrong[j], wrong[k]]; }
    const options = [...wrong]; options.splice(slots[i], 0, q.options[q.answer]);
    return { ...q, options, answer: slots[i] };
  });
}

// Marks the words of the right answer inside an already-escaped source quote, so the
// landing card shows where the answer sits in the reader's own notes. Whole-answer
// phrases are tried first (this also covers CJK answers, which have no spaces).
const HIGHLIGHT_STOP = new Set(['the', 'and', 'with', 'from', 'that', 'this', 'into', 'than', 'then', 'over', 'under', 'your', 'their', 'between', 'minus', 'plus']);
const reEscape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function highlightTerms(escapedText, answer) {
  const text = String(escapedText ?? ''), raw = String(answer ?? '').trim();
  if (!text || !raw) return text;
  const phrase = raw.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const words = (raw.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []).filter(w => !HIGHLIGHT_STOP.has(w));
  const terms = [...new Set([phrase.length >= 2 ? phrase : '', ...words].filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!terms.length) return text;
  // Latin terms need word edges; CJK terms sit inside unbroken text, so only entities are guarded.
  const part = t => /^[\x00-\x7f]+$/.test(t) ? `(?<![&\\p{L}\\p{N}])${reEscape(t)}(?![\\p{L}\\p{N}])` : `(?<!&)${reEscape(t)}`;
  const re = new RegExp(terms.map(part).join('|'), 'giu');
  return text.replace(re, m => `<mark>${m}</mark>`);
}
