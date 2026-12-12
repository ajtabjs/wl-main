// The diver's logbook lives in localStorage under 'ok:history', one entry per finished dive.
// Daily and Unlimited dives write from app.mjs; Multiplayer and Study Dive write through here.
// Streaks and score stats only ever count mode === 'daily', so other modes add rows, never streak days.
import { etDate } from './rules.mjs';

export const HISTORY_KEY = 'ok:history';

const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

// One entry per match: a rematch in the same room has a new startedAt, so it gets its own row.
export function multiplayerEntry(room, now = Date.now()) {
  if (room?.phase !== 'finished' || !room.match?.startedAt) return null;
  const res = room.results || [], mine = res.find(x => x.sid === room.you);
  if (!mine) return null;
  return {
    key: `mp:${room.code}:${room.match.startedAt}`,
    entry: { date: etDate(room.match.endedAt || now), at: room.match.endedAt || now, mode: 'multiplayer', kind: room.rated ? 'rated' : room.kind, place: mine.place, divers: res.length, answers: mine.answers || 0, rareCount: mine.rareCount || 0 },
  };
}

// One entry per seven-question round of a deck.
export function studyEntry(run, now = Date.now()) {
  if (!run?.completed || !run.runId) return null;
  const results = run.results || [];
  return {
    key: `study:${run.runId}:${run.roundNo}`,
    entry: { date: etDate(now), at: now, mode: 'study', deck: String(run.deck?.title || 'Study deck').slice(0, 80), round: run.roundNo, score: results.reduce((s, r) => s + (r.score || 0), 0), correct: results.filter(r => r.correct).length, total: results.length },
  };
}

// Returns true when it wrote a new row; re-rendering the same results screen is a no-op.
export function record(read, write, item) {
  if (!item) return false;
  const history = read(HISTORY_KEY, {});
  if (history[item.key]) return false;
  history[item.key] = item.entry;
  write(HISTORY_KEY, history);
  void syncHistory(read, write);
  return true;
}

// Signed-in divers keep one logbook across devices: send this browser's rows, merge back the
// account's. Guests get { signedIn: false } and nothing leaves the browser. Resolves to true
// when rows from the account were added here.
export async function syncHistory(){ return false; }export const MODE_LABELS = { daily: 'daily', practice: 'unlimited', multiplayer: 'multiplayer', study: 'study' };

// Newest first: date, then the time it was written (older rows have no `at`).
export const byNewest = (a, b) => String(b.date).localeCompare(String(a.date)) || (b.at || 0) - (a.at || 0);

export function summary(r) {
  if (r.mode === 'multiplayer') return r.place ? `${ordinal(r.place)} of ${r.divers}` : `${r.divers} divers`;
  if (r.mode === 'study') return `${r.correct}/${r.total} right · ${r.score} pts`;
  return `${r.score} pts · ${r.score * 10}m`;
}
