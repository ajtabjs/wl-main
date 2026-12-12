// Study Dive results show today's Study Dive rank; buddy choices are mirrored to the ranks.
import { api, escape, hooks } from './study-core.mjs';
import { myRank } from './ranks.mjs';

hooks.resultsExtras.push(() => {
  setTimeout(async () => {
    const el = document.getElementById('rank-row'); if (!el) return;
    try {
      const r = await myRank('study');
      if (!r.you) { el.innerHTML = `<img src="./assets/pxi-study.svg" alt="" width="24" height="24"><span>questions written from your notes count toward today’s ranks</span><span class="cyan">RANKS ▸</span>`; return; }
      el.innerHTML = `<img src="./assets/pxi-study.svg" alt="" width="24" height="24"><span>today <b class="gold">#${r.you.rank}</b> · ${r.you.value} correct${r.you.aheadRank ? ` · ${r.you.gap} behind #${r.you.aheadRank}` : ''}</span><span class="cyan">RANKS ▸</span>`;
    } catch { el.hidden = true; }
  }, 0);
  return '<button class="rank-row" id="rank-row" data-open-ranks="study"><span>…</span></button>';
});
hooks.buddyChanged = id => api('profile', { buddy: id }).catch(() => {});
export { escape };
