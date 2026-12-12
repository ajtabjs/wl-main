// Study Dive client: upload or import a deck, then play it seven A/B/C/D questions at a time.
import { TIERS, ROUND_MS } from './rules.mjs';
import { Ocean } from './ocean.mjs';
import { Sound } from './sound.mjs';
import { icon } from './icons.mjs';
import { DROP_MS, easeInOut, easeOut, iconFor, tierImage } from './presentation.mjs';
import { LETTERS, STUDY_SCORE, STUDY_TIERS, STUDY_BUDDIES, nextBuddy, parseImport, highlightTerms } from './study-rules.mjs';
import { $, escape, runtime, testMode, read, write, api, track, hooks } from './study-core.mjs';
import './study-features.mjs';
import { record, syncHistory, studyEntry } from './logbook.mjs';
import { openShare, watchShareBar, setShareTracker, studyShare, shareIcon } from './share.mjs';
setShareTracker(track);
let studySpec = null;

const wait = ms => new Promise(resolve => setTimeout(resolve, testMode ? Math.min(ms, 40) : ms));
const settings = { muted: false, lowPower: false, buddy: 'krill', studyBuddy: 'shrimp', ...read('ok:settings', {}) };
const sound = new Sound();
const CLASSIC_BUDDIES = [{ id: 'krill', name: 'The Krill', streak: 0, src: './assets/krill.svg' }, { id: 'schooler', name: 'Schooler', streak: 5, src: './assets/schooler.svg' }, { id: 'rare', name: 'Rare Squid', streak: 14, src: './assets/rare.svg' }, { id: 'deepcut', name: 'Deep Cut Angler', streak: 30, src: './assets/deepcut.svg' }, { id: 'evil', name: 'Evil Krill', streak: 45, src: './assets/evil.svg' }];
const TIER_NAMES = { plankton: 'PLANKTON', schooler: 'SCHOOLER', rare: 'RARE', deepcut: 'DEEP CUT', krillion: 'ONE IN A KRILLION' };
const TIER_NOTES = { plankton: 'A core idea from your notes', schooler: 'A key point from your notes', rare: 'A finer detail from your notes', deepcut: 'A fine detail from your notes', krillion: 'The hardest question of the round' };

let scene = null, decks = [], mastered = 0, run = null, phase = 'intro', busy = false, clockAtServer = 0, clockOffset = 0, autoSent = false, lastTick = -1, visualScore = 0, paused = false, pausePending = null, count = 30, pendingFile = null, scoreAnimation = null;
const now = () => Date.now() + clockOffset + clockAtServer;

// ---------- buddies ----------
function classicBest() {
  const history = read('ok:history', {}), daily = Object.values(history).filter(r => r.mode === 'daily').sort((a, b) => a.date.localeCompare(b.date));
  let best = 0, streak = 0, last = null;
  for (const r of daily) { streak = last && Date.parse(r.date) - Date.parse(last) === 86400000 ? streak + 1 : 1; best = Math.max(best, streak); last = r.date; }
  return best;
}
function buddyById(id) { return STUDY_BUDDIES.find(b => b.id === id) || CLASSIC_BUDDIES.find(b => b.id === id) || STUDY_BUDDIES[0]; }
function buddyUnlocked(b) { return b.mastered !== undefined ? mastered >= b.mastered : classicBest() >= b.streak; }
function applyBuddy() {
  let b = buddyById(settings.studyBuddy);
  if (!buddyUnlocked(b)) { b = STUDY_BUDDIES[0]; settings.studyBuddy = b.id; }
  const img = $('mascot').querySelector('img'); img.src = b.src; img.alt = b.name; $('mascot').dataset.buddy = b.id;
}
function openBuddies() {
  const next = nextBuddy(mastered), prev = [...STUDY_BUDDIES].reverse().find(b => b.mastered <= mastered)?.mastered || 0;
  $('buddy-progress').innerHTML = next ? `<div class="buddy-next"><span class="muted">NEXT: ${escape(next.name)}</span><span><b>${mastered}</b> / ${next.mastered} mastered</span></div><div class="bar"><i style="width:${Math.round((mastered - prev) / (next.mastered - prev) * 100)}%"></i></div>` : `<p>All study buddies unlocked. ${mastered} mastered.</p>`;
  const card = (b, req) => { const open = buddyUnlocked(b); return `<button data-buddy="${b.id}" aria-pressed="${settings.studyBuddy === b.id}" ${open ? '' : 'disabled'} aria-label="${escape(b.name)}${open ? '' : ', locked: ' + req}"><img src="${b.src}" alt=""><span>${escape(b.name)}</span><small>${open ? (settings.studyBuddy === b.id ? 'diving' : 'ready') : req}</small></button>`; };
  $('study-crew').innerHTML = STUDY_BUDDIES.map(b => card(b, b.mastered + ' mastered')).join('');
  $('classic-crew').innerHTML = CLASSIC_BUDDIES.map(b => card(b, b.streak + '-day streak')).join('');
  openDialog('buddy-dialog');
}

// ---------- decks ----------
function deckCard(d) {
  const total = d.total || 0, pct = n => total ? Math.round(n / total * 100) : 0;
  const status = d.status === 'ready' ? `${d.mastered} / ${total} mastered${d.review ? ` · ${d.review} to review` : ''}` : d.status === 'failed' ? `stopped: ${escape(d.error || 'try again')}` : `sounding… ${total} / ${d.target || '?'} ready`;
  const playable = total > 0;
  return `<article class="deck-card" data-deck="${d.id}"><div class="deck-top"><h3>${escape(d.title)}</h3><span class="muted">${total} Q</span></div><div class="bar deck-bar"><i style="width:${pct(d.mastered)}%"></i><b style="width:${pct(d.review)}%"></b></div><div class="deck-bottom"><span class="muted">${status}</span><span class="deck-buttons">${hooks.deckActions.map(f => f(d)).join('')}${playable ? `<button class="quiet" data-play="${d.id}">${d.roundNo ? 'CONTINUE' : 'DIVE'} ▼</button>` : ''}</span></div></article>`;
}
async function loadDecks() {
  try {
    const data = await api('study/decks');
    decks = data.decks; mastered = data.mastered; applyBuddy();
    $('deck-list').innerHTML = decks.length ? decks.map(deckCard).join('') : `<div class="decks-empty"><img src="./assets/buddy-shrimp.svg" alt="" width="64" height="64"><p>No decks yet.</p><p class="muted">Import a JSON question deck or try the sample.</p></div>`;
    hooks.afterDecks.forEach(f => f(data));
  } catch (e) { $('deck-list').innerHTML = `<p class="error">${escape(e.message)}</p>`; }
}

// ---------- upload ----------
const KIND = name => (name.split('.').pop() || '').toLowerCase();
function setStatus(text, tone = '') { $('upload-status').textContent = text; $('upload-status').dataset.tone = tone; }
function setFile(file) {
  pendingFile = file || null;
  $('file-chip').hidden = !file; $('dropzone').hidden = !!file;
  if (file) { $('file-kind').textContent = KIND(file.name).toUpperCase().slice(0, 4); $('file-name').textContent = file.name; $('file-meta').textContent = (file.size / 1024 / 1024).toFixed(1) + ' MB'; }
  $('consent-row').hidden = !file || !['pdf', 'docx', 'doc', 'pptx', 'ppt'].includes(KIND(file?.name || ''));
  $('ai-options').classList.toggle('dim', !!file && KIND(file.name) === 'json');
  setStatus('');
  if (file) void hooks.fileChosen?.(file);
}
async function importJson(text, title) {
  let parsed;
  try { parsed = parseImport(text); } catch (e) { setStatus(e.message, 'error'); return null; }
  setStatus(`importing ${parsed.questions.length} questions…`);
  const { deck } = await api('study/import', { title: title || parsed.title, questions: parsed.questions });
  track('Study Upload', { kind: 'json', questions: parsed.questions.length });
  track('Study Deck Ready', { source: 'json', questions: deck.total });
  return deck;
}
async function submitUpload(e) {
  e.preventDefault();
  if (busy) return;
  const text = $('paste-text').value.trim(), file = pendingFile;
  if (!text && !file) { setStatus('Choose a JSON file or paste a question deck first.', 'error'); return; }
  busy = true; $('study-start').disabled = true;
  const source = file ? KIND(file.name) : 'paste';
  track('Study Upload Started', { source, count });
  try {
    let deck = null;
    if (file && KIND(file.name) === 'json') deck = await importJson(await file.text(), file.name.replace(/\.json$/i, ''));
    else if (!file && /^\s*[[{]/.test(text)) deck = await importJson(text, '');
    else if (hooks.upload) deck = await hooks.upload({ file, text, count, consent: $('mineru-consent').checked, setStatus });
    else setStatus('Import a JSON deck. AI generation is omitted from this offline copy.', 'error');
    if (deck) { setFile(null); $('paste-text').value = ''; setStatus(''); await loadDecks(); if (deck.total) await play(deck.id); }
  } catch (err) { track('Study Upload Failed', { source, status: err.status || 0, error: String(err.message).slice(0, 80) }); setStatus(err.message, 'error'); if (err.status === 402) hooks.paywall?.(err.body); hooks.mini = false; }
  finally { busy = false; $('study-start').disabled = false; }
}

// ---------- dive overlay ----------
function enterGame() {
  $('game').hidden = false; document.body.classList.add('diving');
  if (!scene) { scene = new Ocean($('ocean'), $('mascot')); scene.lowPower = !!settings.lowPower; }
  scene.targetActive = 1; applyBuddy(); applySound();
}
async function exitGame() {
  if (run && !run.completed) { try { await api('study/end', { runId: run.runId }); } catch { /* keep going */ } }
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  run = null; paused = false; $('game').hidden = true; document.body.classList.remove('diving'); setPhase('intro');
  history.replaceState(null, '', '#decks'); await loadDecks(); $('decks').scrollIntoView({ block: 'start' });
}
function setPhase(value) {
  phase = value; document.body.dataset.phase = value; scene?.setPhase(value);
  $('prompt-card').hidden = !['preview', 'answering', 'answered'].includes(value);
  $('options').hidden = !['preview', 'answering', 'answered'].includes(value);
  $('study-dock').hidden = !['preview', 'answering'].includes(value);
  $('landing').hidden = value !== 'landed'; $('results').hidden = value !== 'done';
  $('falling-answer').hidden = value !== 'plunge'; $('tier-ladder').hidden = value !== 'plunge';
  if (value !== 'answering') document.body.classList.remove('timer-hot');
}
function setRun(value) {
  run = value; clockOffset = 0; clockAtServer = typeof run.serverNow === 'number' ? run.serverNow - Date.now() : 0;
  visualScore = run.score; write('ok:study-run', { runId: run.runId }); updateHud();
}
const runScore = () => run?.results.reduce((s, r) => s + r.score, 0) || 0;
function updateHud() {
  $('score').textContent = Math.round(visualScore);
  $('depth').textContent = Math.round(scene?.depth || 0).toLocaleString('en-US') + 'm';
  $('round-label').textContent = run ? (run.completed ? `ROUND ${run.roundNo} COMPLETE` : `Q ${Math.min(run.questions.length, run.q + 1)} OF ${run.questions.length} · ROUND ${run.roundNo}`) : 'STUDY DIVE';
  document.querySelectorAll('#round-dots i').forEach((dot, i) => {
    dot.hidden = !!run && i >= run.questions.length;
    const r = run?.results.find(x => x.q === i);
    dot.className = r ? (r.correct ? 'done' : 'missed') : i === (run?.q ?? -1) ? 'active' : '';
    dot.style.setProperty('--dot-color', r ? (r.correct ? TIERS[r.tier]?.color || '#4de3ff' : '#ff5d8f') : '#26364b');
  });
}
async function play(deckId) {
  if (busy && phase !== 'intro') return;
  await sound.init();
  try {
    const state = await api('study/start', { deckId });
    await hooks.prepareRun?.(state);
    enterGame(); setRun(state);
    history.replaceState(null, '', '#dive');
    track('Study Dive Started', { round: state.roundNo, questions: state.questions.length });
    resume();
  } catch (e) { setStatus(e.message, 'error'); alertDeck(deckId, e.message); }
}
function alertDeck(deckId, message) { const card = document.querySelector(`[data-deck="${deckId}"] .deck-bottom .muted`); if (card) card.textContent = message; }
function resume() {
  if (run.completed) return showResults();
  if (run.qStart === null && run.results.length) { const last = run.results.at(-1); return showLanding(last); }
  showQuestion();
}
function renderFigure(q) {
  const box = $('prompt-figure');
  const parts = hooks.renderBlocks ? hooks.renderBlocks(q) : '';
  box.innerHTML = parts; box.hidden = !parts;
}
function renderText(el, text) { if (hooks.renderMath) el.innerHTML = hooks.renderMath(text); else el.textContent = text; }
function showQuestion() {
  const q = run.questions[run.q];
  setPhase('preview'); autoSent = false; lastTick = -1;
  $('prompt-number').textContent = `QUESTION ${run.q + 1} OF ${run.questions.length}${q.tier === 'krillion' ? ' · THE GEM' : ''}`;
  renderText($('prompt-text'), q.text); renderFigure(q);
  $('options').innerHTML = q.options.map((o, i) => `<button class="opt" data-choice="${i}" disabled><span class="opt-key">${LETTERS[i]}</span><span class="opt-text"></span><span class="opt-mark" aria-hidden="true"></span></button>`).join('');
  $('options').querySelectorAll('.opt-text').forEach((el, i) => renderText(el, q.options[i]));
  fitCard();
  const depth = runScore() * 10;
  scene.setDepth(depth); scene.roundBase = depth; scene.roundIndex = run.q; scene.round(depth);
  updateHud(); tick();
}
function fitCard() { requestAnimationFrame(() => document.documentElement.style.setProperty('--card-h', $('prompt-card').offsetHeight + 'px')); }
addEventListener('resize', () => { if (['preview', 'answering', 'answered'].includes(phase)) fitCard(); });
function tick() {
  if (run && ['preview', 'answering'].includes(phase) && !paused) {
    const remaining = run.qStart + ROUND_MS - now();
    if (now() < run.qStart) {
      const n = Math.max(1, Math.ceil((run.qStart - now()) / 1000));
      $('preview-label').textContent = `descending · the clock starts in ${n}`; $('timer-number').textContent = n;
      document.documentElement.style.setProperty('--time', 1);
    } else {
      if (phase === 'preview') { setPhase('answering'); $('preview-label').textContent = 'tap an answer · or press A–D'; $('options').querySelectorAll('.opt').forEach(b => b.disabled = false); }
      const seconds = Math.max(0, Math.ceil(remaining / 1000));
      document.body.classList.toggle('timer-hot', remaining <= 3050);
      $('timer-number').textContent = seconds;
      document.documentElement.style.setProperty('--time', Math.max(0, remaining / ROUND_MS));
      document.documentElement.style.setProperty('--urgency', seconds <= 3 && !scene.reduced ? (1 - seconds / 4) * (.35 + Math.sin(Date.now() * .012) * .2) : 0);
      if (seconds > 0 && seconds <= 3 && seconds !== lastTick) { sound.event('tick'); lastTick = seconds; }
      if (remaining <= 0 && !autoSent && !busy) { autoSent = true; void choose(null, true); }
    }
  } else document.documentElement.style.setProperty('--urgency', 0);
  if (scene && run) $('depth').textContent = Math.round(scene.depth).toLocaleString('en-US') + 'm';
}
async function choose(choice, timeout = false) {
  if (!run || busy || phase !== 'answering' || paused) return;
  busy = true; setPhase('answered');
  const buttons = [...$('options').querySelectorAll('.opt')];
  buttons.forEach(b => b.disabled = true);
  if (choice !== null) buttons[choice]?.classList.add('picked');
  try {
    const before = runScore();
    const response = await api('study/answer', { runId: run.runId, q: run.q, choice, timeout });
    if (response.alreadyScored) { setRun(response.state); busy = false; return resume(); }
    const result = response.result;
    setRun(response.state); visualScore = before; updateHud();
    track('Study Answer', { correct: result.correct, tier: result.tierPlayed, timeout });
    await reveal(result, choice, buttons);
    if (result.correct) await plunge(result, before); else showLanding(result);
  } catch (e) { $('preview-label').textContent = e.message; setPhase('answering'); buttons.forEach(b => b.disabled = false); }
  finally { busy = false; }
}
function bump(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
async function reveal(result, choice, buttons) {
  const right = buttons[result.answer];
  right?.classList.add('right'); if (right) right.querySelector('.opt-mark').innerHTML = `<img src="./assets/pxi-right.svg" alt="" width="24" height="24">`;
  if (result.correct) {
    sound.event('submit');
    const flash = document.querySelector('.flash'); flash.style.background = '#bff4ff'; bump(flash, 'on');
    const r = right.getBoundingClientRect(); for (let i = 0; i < 14; i++) scene.typeAt(r.left + Math.random() * r.width, r.top + Math.random() * r.height, 1);
    $('float-score').hidden = false; $('float-score').innerHTML = `${tierImage(result.tier)}<span style="color:${TIERS[result.tier].color}">+${result.score} · ${TIER_NAMES[result.tier]}</span>`; bump($('float-score'), 'up');
    await wait(900);
  } else {
    sound.event(choice === null ? 'reject' : 'miss');
    if (choice !== null) { const wrong = buttons[choice]; wrong.classList.add('wrong'); wrong.querySelector('.opt-mark').innerHTML = `<img src="./assets/pxi-wrong.svg" alt="" width="24" height="24">`; bump(wrong, 'shake'); }
    else $('preview-label').textContent = 'time is up';
    right?.classList.add('reveal'); bump($('game'), 'shake'); bump(document.querySelector('.wrong-glow'), 'on');
    await wait(1500);
  }
  $('float-score').hidden = true;
}
function animateScore(from, to, gold = false) {
  if (scoreAnimation) cancelAnimationFrame(scoreAnimation);
  const started = performance.now(), duration = testMode ? 60 : gold ? 1100 : 700;
  const frame = t => { const p = Math.min(1, (t - started) / duration), e = 1 - (1 - p) ** 4; visualScore = from + (to - from) * e; $('score').textContent = Math.round(visualScore); if (p < 1) scoreAnimation = requestAnimationFrame(frame); else { visualScore = to; if (gold) bump($('score'), 'slam'); } };
  scoreAnimation = requestAnimationFrame(frame);
}
async function plunge(result, oldScore) {
  setPhase('plunge'); document.body.dataset.tier = result.tier;
  const q = run.questions[result.q], fall = $('falling-answer'), ladder = $('tier-ladder'), color = TIERS[result.tier].color;
  fall.textContent = `“${String(q.options[result.answer]).toUpperCase().slice(0, 40)}”`; fall.style.color = color; fall.style.setProperty('--chip-color', color);
  ladder.innerHTML = STUDY_TIERS.map(id => `<div class="tier-line" data-tier="${id}" data-score="${STUDY_SCORE[id]}" style="--line-color:${TIERS[id].color}"><span>${tierImage(id)}${TIERS[id].name.toUpperCase()} · ${STUDY_SCORE[id]}</span></div>`).join('');
  const duration = testMode ? 80 : DROP_MS[result.tier], began = performance.now(); let lastPassed = -1;
  sound.event('sink');
  await new Promise(resolve => {
    const frame = t => {
      const p = Math.min(1, (t - began) / duration), e = easeInOut(p);
      scene.drop(oldScore * 10, result, p);
      const sway = Math.sin(p * (result.tier === 'krillion' ? 24 : 16)) * (1 - p) * (result.tier === 'krillion' ? 26 : 14);
      fall.style.left = `calc(50% - 24px + ${sway}px)`; fall.style.top = (scene.layout().height / 2 - 60) + 'px';
      const travelled = 90 + (result.score * 10 - 90) * e;
      [...ladder.children].forEach((line, i) => { if (travelled >= Number(line.dataset.score) * 10 - 4 && !line.classList.contains('active')) { line.classList.add('active'); if (i > lastPassed) { sound.event('tier'); lastPassed = i; } } });
      if (p < 1) requestAnimationFrame(frame); else { scene.cameraDepth = scene.cameraTarget; resolve(); }
    };
    requestAnimationFrame(frame);
  });
  showLanding(result, oldScore);
}
function showLanding(result, oldScore = runScore() - result.score) {
  setPhase('landed');
  const q = run.questions[result.q], tier = result.correct ? TIERS[result.tier] : null;
  document.body.dataset.tier = result.correct ? result.tier : 'miss';
  // Right answers are always cyan; the tier colour only marks the score.
  document.documentElement.style.setProperty('--tier', result.correct ? '#4de3ff' : '#7d93b8');
  const img = $('land-icon'); img.src = result.correct ? './assets/' + (iconFor(result.tier) || 'plankton') + '.svg' : buddyById(settings.studyBuddy).src; img.classList.toggle('sad', !result.correct);
  $('land-tier').textContent = result.correct ? TIER_NAMES[result.tier] : (result.choice === null ? 'TIME RAN OUT' : 'NOTHING LANDED');
  const answerText = q.options[result.answer] ?? '—';
  renderText($('land-answer'), result.correct ? `“${answerText}”` : (result.choice === null ? '—' : q.options[result.choice]));
  $('land-answer').classList.toggle('struck', !result.correct && result.choice !== null);
  $('land-points').innerHTML = result.correct ? `<b style="color:${tier?.color}">+${result.score} PTS</b> · sink ${(result.score * 10).toLocaleString('en-US')}m<small>${TIER_NOTES[result.tier]}</small>` : `<b>+0 PTS</b> · you hold at ${(runScore() * 10).toLocaleString('en-US')}m`;
  const parts = [];
  if (!result.correct) parts.push(`<div class="land-block answer"><p class="rule">THE ANSWER</p><p class="land-right" data-math><span class="land-key">${escape(LETTERS[result.answer])}</span><span></span></p></div>`);
  if (result.quote) parts.push(`<div class="land-block notes"><p class="rule">FROM YOUR NOTES${result.sourceRef ? ' · ' + escape(result.sourceRef) : ''}</p><blockquote>“${highlightTerms(escape(result.quote), answerText)}”</blockquote></div>`);
  if (result.whyNot) parts.push(`<div class="land-block why"><p class="rule">WHY NOT THE OTHERS</p><p>${escape(result.whyNot)}</p></div>`);
  if (!result.correct) parts.push(`<p class="resurface">↻ this one resurfaces in round ${result.resurfaces + 1}</p>`);
  $('land-source').innerHTML = parts.join(''); $('land-source').hidden = !parts.length;
  const right = $('land-source').querySelector('.land-right span:not(.land-key)'); if (right) renderText(right, answerText);
  $('next-btn').innerHTML = run.completed ? `SURFACE ${icon('descend', 'pxi-flip')}` : `DESCEND ${icon('descend')}`;
  $('flag-btn').dataset.question = q.id;
  if (result.correct) {
    sound.event(result.tier);
    const gold = result.tier === 'krillion';
    if (result.score >= 60) { scene.burst(gold ? '#ffd166' : '#4de3ff', gold ? 36 : 22); const flash = document.querySelector('.flash'); flash.style.background = gold ? '#ffd166' : '#bff4ff'; bump(flash, 'on'); }
    if (gold) bump($('mascot'), 'celebrate');
    animateScore(oldScore, runScore(), gold);
  } else { visualScore = runScore(); }
  scene.target = runScore() * 10; scene.moveCamera(runScore() * 10 + 30, testMode ? 1 : 500);
  updateHud();
}
async function next() {
  if (busy) return; busy = true;
  try {
    if (run.completed) { sound.event('surface'); scene.moveCamera(-45, testMode ? 1 : Math.min(6000, Math.max(2000, (runScore() * 10 + 30) * 2)), easeOut); await showResults(); return; }
    sound.event('begin'); setRun(await api('study/next', { runId: run.runId })); showQuestion();
  } catch (e) { $('land-points').textContent = e.message; }
  finally { busy = false; }
}
async function showResults() {
  setPhase('done'); visualScore = runScore(); scene.setDepth(0); updateHud();
  const d = run.deck, score = runScore(), correct = run.results.filter(r => r.correct).length;
  record(read, write, studyEntry(run));
  if (!read('ok:study-completed:' + run.runId, false)) { track('Study Dive Completed', { round: run.roundNo, correct, score }); write('ok:study-completed:' + run.runId, true); }
  try { const fresh = await api('study/decks'); mastered = fresh.mastered; decks = fresh.decks; } catch { /* offline */ }
  const deck = decks.find(x => x.id === run.deckId) || d, nb = nextBuddy(mastered), pct = n => deck.total ? Math.round(n / deck.total * 100) : 0;
  const unlocked = STUDY_BUDDIES.filter(b => b.mastered > 0 && b.mastered <= mastered && !read('ok:buddy-seen:' + b.id, false));
  unlocked.forEach(b => write('ok:buddy-seen:' + b.id, true));
  const allDone = deck.total && deck.mastered >= deck.total;
  $('results').innerHTML = `<header class="result-header"><span class="result-brand">◈ STUDY DIVE</span><span>ROUND ${run.roundNo} COMPLETE</span></header>
<div class="result-score"><strong>${score}</strong><span>-${(score * 10).toLocaleString('en-US')}m</span></div>
<p class="rule">${escape(deck.title).toUpperCase()}</p>
<div class="mastery-line"><span>${allDone ? '<b class="gold">DECK MASTERED</b> ' : ''}mastered <b class="gold">${deck.mastered}</b> / ${deck.total}</span><span class="muted">${correct} of ${run.results.length} right${deck.review ? ' · ' + deck.review + ' to review' : ''}</span></div>
<div class="bar deck-bar"><i style="width:${pct(deck.mastered)}%"></i><b style="width:${pct(deck.review)}%"></b></div>
<div class="share-cta"><button type="button" class="share-open">${shareIcon} ${allDone ? 'SHARE: DECK MASTERED' : 'SHARE MY PROGRESS'}</button></div><p class="share-cta-note">Only the deck title and your stats are shared — never your notes.</p>
${unlocked.map(b => `<div class="unlock-card"><img src="${b.src}" alt="" width="72" height="72"><span><small>NEW BUDDY UNLOCKED</small><b>${escape(b.name)}</b><span class="muted">${b.mastered} questions mastered</span></span><button class="quiet" data-buddy-pick="${b.id}">DIVE WITH ${escape(b.name).toUpperCase()} ▸</button></div>`).join('')}
<button class="buddy-row" data-action="buddies"><img src="${buddyById(settings.studyBuddy).src}" alt="" width="32" height="32"><span>${nb ? `next buddy at <b class="gold">${nb.mastered} mastered</b>` : 'every buddy unlocked'}</span><span class="cyan">BUDDIES ▸</span></button>
${hooks.resultsExtras.map(f => f(run)).join('')}
<p class="rule">THE CATCH · TAP FOR SOURCE</p>
<ul class="answer-review">${run.results.map((r, i) => { const q = run.questions[i]; const color = r.correct ? TIERS[r.tier].color : '#ff5d8f'; return `<li><button class="review-toggle" aria-expanded="false" data-study-review="${i}" style="--dot-color:${color}"><span class="review-number">${i + 1}</span><i class="review-dot ${r.correct ? '' : 'miss'}"></i><span class="review-question">${escape(q.text)}<small${r.correct ? '' : ' class="pink"'}>${r.correct ? escape(q.options[r.answer]) : (r.choice === null ? 'timed out' : 'missed') + ' · resurfaces in round ' + (r.resurfaces + 1)}</small></span><span class="review-points">${r.score}</span><span class="review-sign">+</span></button><div class="review-expanded" hidden><p><b>${LETTERS[r.answer]}</b> · ${escape(q.options[r.answer])}</p>${r.quote ? `<blockquote>“${escape(r.quote)}”</blockquote>` : ''}${r.whyNot ? `<p class="muted">${escape(r.whyNot)}</p>` : ''}</div></li>`; }).join('')}</ul>
<div class="actions"><button class="begin-btn" data-play="${run.deckId}">▼ NEXT ROUND ▼</button></div>
<div class="actions"><button class="quiet" data-action="decks">MY DECKS ◈</button><button class="quiet" data-action="upload">+ NEW STUDY DIVE</button></div>
<div class="share-bar"><button type="button" class="share-next" data-play="${run.deckId}">NEXT ROUND ▼</button><button type="button" class="share-open" aria-label="Share">${shareIcon}</button></div>`;
  $('results').scrollTop = 0;
  studySpec = { title: allDone ? 'SHARE YOUR FINISHED DECK' : 'SHARE YOUR PROGRESS', ...studyShare({ title: deck.title, mastered: deck.mastered, total: deck.total, round: run.roundNo, correct, answered: run.results.length, score, buddy: buddyById(settings.studyBuddy) }) };
  $('results').style.setProperty('--share-accent', '#b9a2ff');
  watchShareBar($('results'));
}

// ---------- pause ----------
async function pauseRun() {
  if (!run || !['preview', 'answering'].includes(phase) || paused) return;
  paused = true;
  const held = Math.max(0, Math.ceil((run.qStart + ROUND_MS - now()) / 1000));
  $('pause-note').textContent = `TIMER HELD AT ${Math.min(25, held)}s`;
  try { pausePending = api('study/pause', { runId: run.runId, paused: true }); setRun(await pausePending); } catch { paused = false; } finally { pausePending = null; }
}
async function resumeRun() {
  if (document.querySelector('dialog[open]') || !paused || !run) return;
  try { if (pausePending) await pausePending; setRun(await api('study/pause', { runId: run.runId, paused: false })); paused = false; tick(); } catch { $('preview-label').textContent = 'Could not resume. Open the menu and try again.'; }
}
function openDialog(id) { document.querySelectorAll('dialog[open]').forEach(d => d.close()); $(id).showModal(); if (run) void pauseRun(); }
function applySound() { sound.mute(!!settings.muted); $('mute-btn').setAttribute('aria-pressed', String(!!settings.muted)); $('mute-btn').setAttribute('aria-label', settings.muted ? 'Turn sound on' : 'Turn sound off'); $('mute-btn').innerHTML = icon(settings.muted ? 'soundOff' : 'soundOn'); }

// ---------- events ----------
$('upload-form').addEventListener('submit', submitUpload);
$('file-input').addEventListener('change', e => setFile(e.target.files[0]));
$('file-clear').addEventListener('click', () => { $('file-input').value = ''; setFile(null); });
['dragenter', 'dragover'].forEach(t => $('dropzone').addEventListener(t, e => { e.preventDefault(); $('dropzone').classList.add('over'); }));
['dragleave', 'drop'].forEach(t => $('dropzone').addEventListener(t, e => { e.preventDefault(); $('dropzone').classList.remove('over'); }));
$('dropzone').addEventListener('drop', e => { const f = e.dataTransfer?.files?.[0]; if (f) setFile(f); });
document.querySelectorAll('[data-count]').forEach(b => b.addEventListener('click', () => { count = Number(b.dataset.count); document.querySelectorAll('[data-count]').forEach(x => x.setAttribute('aria-checked', String(x === b))); hooks.countChanged?.(count); }));
$('sample-btn').addEventListener('click', async () => { track('Study Sample Started'); try { const { deck } = await api('study/sample', {}); await loadDecks(); await play(deck.id); } catch (e) { setStatus(e.message, 'error'); } });
$('next-btn').addEventListener('click', next);
$('menu-btn').addEventListener('click', () => openDialog('pause-dialog'));
$('mute-btn').addEventListener('click', async () => { await sound.init(); settings.muted = !settings.muted; write('ok:settings', settings); applySound(); });
$('mascot').addEventListener('click', async () => { await sound.init(); sound.event('blub'); bump($('mascot'), 'poked'); });
$('flag-btn').addEventListener('click', () => { $('flag-reason').value = ''; openDialog('flag-dialog'); });
$('flag-form').addEventListener('submit', async () => { const id = $('flag-btn').dataset.question; try { await api('study/flag', { questionId: id, reason: $('flag-reason').value }); track('Study Question Flagged'); $('flag-btn').textContent = 'thanks · flagged'; } catch (e) { $('flag-btn').textContent = e.message; } });
document.querySelectorAll('dialog').forEach(d => { d.addEventListener('close', () => void resumeRun()); d.addEventListener('click', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }); });
document.addEventListener('click', e => {
  if (e.target.closest('.share-open') && studySpec && phase === 'done') { void openShare(studySpec); return; }
  const close = e.target.closest('[data-close]'); if (close) close.closest('dialog')?.close();
  const opt = e.target.closest('[data-choice]'); if (opt && !opt.disabled) void choose(Number(opt.dataset.choice));
  const p = e.target.closest('[data-play]'); if (p) void play(p.dataset.play);
  const b = e.target.closest('[data-buddy]'); if (b && !b.disabled) { settings.studyBuddy = b.dataset.buddy; write('ok:settings', settings); applyBuddy(); openBuddies(); hooks.buddyChanged?.(b.dataset.buddy); }
  const pick = e.target.closest('[data-buddy-pick]'); if (pick) { settings.studyBuddy = pick.dataset.buddyPick; write('ok:settings', settings); applyBuddy(); pick.textContent = 'DIVING TOGETHER ✓'; }
  const r = e.target.closest('[data-study-review]'); if (r) { const open = r.getAttribute('aria-expanded') === 'true'; r.setAttribute('aria-expanded', String(!open)); r.querySelector('.review-sign').textContent = open ? '+' : '−'; r.nextElementSibling.hidden = open; }
  const a = e.target.closest('[data-action]');
  if (a) {
    const action = a.dataset.action;
    if (action === 'buddies') openBuddies();
    if (action === 'end') void exitGame();
    if (action === 'decks') void exitGame();
    if (action === 'upload') void exitGame().then(() => $('upload').scrollIntoView({ block: 'start' }));
    hooks.actions[action]?.(a);
  }
});
document.addEventListener('keydown', e => {
  if (phase !== 'answering' || document.querySelector('dialog[open]') || ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  const k = e.key.toUpperCase(), i = LETTERS.indexOf(k) >= 0 ? LETTERS.indexOf(k) : ['1', '2', '3', '4'].indexOf(k);
  if (i >= 0 && i < (run?.questions[run.q]?.options.length || 0)) { e.preventDefault(); void choose(i); }
});
let audioLocked = false; const unlockAudio = () => { audioLocked = sound.ac?.state !== 'running'; if (audioLocked && !settings.muted) void sound.init(); };
addEventListener('pointerdown', unlockAudio, true); addEventListener('keydown', unlockAudio, true);
function viewport() { document.documentElement.style.setProperty('--vh', (window.visualViewport?.height || innerHeight) + 'px'); }
viewport(); window.visualViewport?.addEventListener('resize', viewport); addEventListener('resize', viewport);

window.render_game_to_text = () => JSON.stringify({ page: 'study', phase, decks: decks.map(d => ({ id: d.id, title: d.title, total: d.total, mastered: d.mastered, status: d.status })), mastered, round: run?.roundNo ?? null, q: run?.q ?? null, question: run?.questions[run.q]?.text || null, options: run?.questions[run.q]?.options || [], score: Math.round(visualScore), targetScore: runScore(), depth: Math.round(scene?.depth || 0), results: run?.results.map(r => ({ correct: r.correct, tier: r.tier, score: r.score, answer: r.answer })) || [], seconds: run && run.qStart ? Math.max(0, Math.ceil((run.qStart + ROUND_MS - now()) / 1000)) : null, paused, buddy: settings.studyBuddy, sound: { state: sound.ac?.state || 'not-started', muted: sound.muted } });
window.advanceTime = async ms => { if (!runtime.local) return; clockOffset += Math.max(0, ms); if (scene) { scene.time += ms / 1000; scene.depth = scene.target; scene.cameraDepth = scene.cameraTarget; scene.cameraJob = null; scene.draw(); } tick(); await new Promise(r => setTimeout(r, 0)); };
setInterval(tick, 80);

hooks.app = { play, loadDecks, setStatus, openDialog, exitGame, enterGame, setFile, run: () => run, decks: () => decks, mastered: () => mastered, count: () => count, file: () => pendingFile };
track('Study Opened', { referrer: document.referrer ? new URL(document.referrer).hostname : '' });
(async () => {
  await loadDecks();
  await Promise.all((hooks.boot || []).map(f => f()));
  const saved = read('ok:study-run', null);
  if (saved?.runId && location.hash === '#dive') {
    try { const state = await api('study/state?run=' + encodeURIComponent(saved.runId)); if (!state.completed) { await hooks.prepareRun?.(state); enterGame(); setRun(state); if (state.pausedAt) setRun(await api('study/pause', { runId: state.runId, paused: false })); resume(); } } catch { write('ok:study-run', null); }
  }
})();

// Signed-in divers: pull the account's logbook into this browser on every visit.
void syncHistory(read, write);
