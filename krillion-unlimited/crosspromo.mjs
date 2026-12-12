// Results-page recommendations: experiment pk-results-crosspromo (docs/analytics.md).
// control = the page as it was; test = cards for the modes this player has not just played.
import { icon } from './icons.mjs';

export const EXPERIMENT = 'pk-results-crosspromo';
const CARDS = {
  unlimited: { href: './unlimited.html', icon: 'practice', kicker: 'KRILLION UNLIMITED', title: 'Keep diving', text: 'Numbered dives with the same timer and tiers. Play as many as you like; your daily streak stays safe.' },
  multiplayer: { href: './krillion-multiplayer.html', icon: 'multiplayer', kicker: 'MULTIPLAYER · LIVE', title: 'Pass the jelly', text: 'Name a rare answer before the fuse runs out; the last diver with air wins. Quick play, or a private room for friends.' },
  study: { href: './study.html', icon: 'study', kicker: 'STUDY DIVE', title: 'Dive through your own notes', text: 'Paste notes or upload a PDF and get a quiz you play like this one. Your first file is free.' },
};
// Daily players are pointed at Unlimited and Multiplayer; Unlimited players at Multiplayer. Study for both.
export const cardsFor = mode => mode === 'daily' ? ['unlimited', 'multiplayer', 'study'] : mode === 'practice' ? ['multiplayer', 'study'] : [];

export function crossPromoHtml(mode) {
  const ids = cardsFor(mode);
  if (!ids.length) return '';
  return `<p class="rule">MORE WAYS TO DIVE</p><div class="crosspromo">${ids.map(id => { const c = CARDS[id]; return `<a class="promo-card promo-${id}" href="${c.href}" data-promo="${id}">${icon(c.icon)}<span><small>${c.kicker}</small><strong>${c.title}</strong><span>${c.text}</span></span></a>`; }).join('')}</div>`;
}
