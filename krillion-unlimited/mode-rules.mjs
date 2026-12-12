// Rules shared by the server (src/modes.mjs) and the browser (public/mode-game.mjs) for the
// extra solo modes. See docs/prd/2026-11-27-noillirk-endless-1v1.md §3–4.
import { TIERS } from './rules.mjs';

export const AIR = 3;
export const NOILLIRK_ROUNDS = 7;
export const MODE_NAMES = { endless: 'Krillion Endless', noillirk: 'Noillirk practice', 'noillirk-daily': 'Noillirk daily' };

/** Endless: a pass or a timeout costs a tank, a gem gives one back (never above three). */
export function airAfter(air, tier) {
  if (!tier) return air - 1;
  if (tier === 'krillion') return Math.min(AIR, air + 1);
  return air;
}
export const endlessScore = tier => tier ? TIERS[tier].score : 0;

// Noillirk scores by where the answer sits on the prompt's top-10 board: the bank lists
// answers most familiar first, so the board is its first ten entries (marked as an estimate).
export const NOILLIRK_BANDS = [
  { key: 'top1', name: '#1 Answer', max: 1, score: 100, color: '#ffd166' },
  { key: 'top3', name: 'Runner-up', max: 3, score: 75, color: '#8fe9ff' },
  { key: 'top5', name: 'Top 5', max: 5, score: 50, color: '#4de3ff' },
  { key: 'top10', name: 'Top 10', max: 10, score: 25, color: '#9fb0c8' },
  { key: 'off', name: 'Off the board', max: Infinity, score: 10, color: '#7d93b8' },
];
export const noillirkBand = rank => rank ? NOILLIRK_BANDS.find(b => rank <= b.max) : null;
export const noillirkScore = rank => noillirkBand(rank)?.score || 0;
export const boardOf = answers => answers.slice(0, 10).map(a => a.answer);
/** A prompt makes a fair Noillirk round when its top ten are all familiar answers. */
export const noillirkReady = q => q.answers.length >= 20 && q.answers.slice(0, 10).every(a => a.tier === 'plankton' || a.tier === 'schooler');

export function noillirkTitle(score) {
  if (score >= 600) return ['Mind Reader', 'You think exactly like the crowd.'];
  if (score >= 450) return ['Crowd Surfer', 'Riding the most popular answers to the top.'];
  if (score >= 300) return ['School Swimmer', 'Mostly with the school, now and then off on your own.'];
  if (score >= 150) return ['Lone Krill', 'Your answers are right, just not the ones everyone gives.'];
  return ['Trench Hermit', 'Nobody thinks like you. In Krillion that would be a compliment.'];
}

// Endless depth zones and the milestone toasts the run shows on the way down.
export const ZONES = [[0, 'Sunlight zone'], [200, 'Twilight zone'], [1000, 'Midnight zone'], [4000, 'Abyssal zone'], [6000, 'Hadal zone'], [11000, 'Deeper than the Mariana Trench']];
export const zoneAt = depth => ZONES.filter(([d]) => depth >= d).at(-1)[1];
export const milestonesBetween = (from, to) => { const out = []; for (let m = Math.floor(from / 1000) + 1; m * 1000 <= to; m++) out.push(m * 1000); return out; };
