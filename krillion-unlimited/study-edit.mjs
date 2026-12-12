// Study Dive deck editor: rename, delete, edit or remove questions (with undo) and AI revisions.
import { $, api, escape, hooks, track } from './study-core.mjs';
import { LETTERS, STUDY_TIERS } from './study-rules.mjs';

const TIER_LABEL = { plankton: 'Plankton', schooler: 'Schooler', rare: 'Rare', deepcut: 'Deep Cut', krillion: 'Krillion ★' };
const root = document.createElement('section');
root.id = 'editor'; root.className = 'editor'; root.hidden = true; root.setAttribute('aria-live', 'polite');
document.body.append(root);
let deck = null, questions = [], filter = 'all', undo = null, revision = null, lastApplied = null;
const math = t => hooks.renderMath ? hooks.renderMath(t) : escape(t);

async function open(id) {
  const data = await api('study/deck?id=' + encodeURIComponent(id));
  deck = data.deck; questions = data.questions; await hooks.prepareRun?.({ questions });
  root.hidden = false; document.body.classList.add('editing');
  renderList();
}
function close() { root.hidden = true; document.body.classList.remove('editing'); deck = null; revision = null; hooks.app.loadDecks(); }
const kindOf = q => q.figure ? 'FIG' : q.table ? 'TABLE' : /\\\(|\\\[/.test(q.text) ? 'MATH' : 'TEXT';
const FILTERS = { all: () => true, flagged: q => q.flagged, figures: q => !!q.figure, tables: q => !!q.table, hard: q => ['rare', 'deepcut', 'krillion'].includes(q.difficulty) };

function renderList() {
  const counts = Object.fromEntries(Object.entries(FILTERS).map(([k, f]) => [k, questions.filter(f).length]));
  const shown = questions.filter(FILTERS[filter]);
  root.innerHTML = `<div class="editor-inner">
<div class="editor-top"><button class="quiet back" data-ed="close" aria-label="Back to my decks">←</button><span class="study-kicker">◈ EDIT DECK</span><span class="spacer"></span><button class="quiet danger" data-ed="delete-deck">DELETE DECK</button></div>
<label class="muted small-label" for="deck-title">Deck name</label><input id="deck-title" class="field big" value="${escape(deck.title)}" maxlength="80">
<div class="chips filter-chips">${Object.entries(counts).filter(([k, n]) => k === 'all' || n).map(([k, n]) => `<button class="chip" data-filter="${k}" aria-pressed="${filter === k}">${k.toUpperCase()} ${n}</button>`).join('')}</div>
<ul class="q-list">${shown.map(q => `<li><span class="q-kind">${kindOf(q)}</span><button class="q-open" data-edit="${q.id}"><span class="q-text">${math(q.text)}</span><small>${q.flagged ? '<b class="pink">flagged · looks wrong</b>' : `${LETTERS[q.answer]} · ${TIER_LABEL[q.difficulty]}${q.origin === 'edited' ? ' · edited' : ''}${q.mastered ? ' · mastered' : ''}`}</small></button><button class="quiet icon-btn" data-edit="${q.id}" aria-label="Edit question">✎</button><button class="quiet icon-btn danger" data-remove="${q.id}" aria-label="Delete question">✕</button></li>`).join('') || '<li class="muted">No questions here.</li>'}</ul>
<button class="quiet add-q" data-edit="new">+ ADD A QUESTION</button>
${undo ? `<div class="toast"><span>Deleted “${escape(undo.text.slice(0, 40))}…”</span><button class="quiet" data-ed="undo">UNDO</button></div>` : ''}
${lastApplied ? `<div class="toast"><span>Applied ${lastApplied.count} AI changes.</span><button class="quiet" data-ed="undo-revision">UNDO REVISION</button></div>` : ''}
</div>`;
}
const ASKS = { 'FIX FLAGGED': 'Fix the flagged questions so each has one clearly right answer.', HARDER: 'Make the easiest questions harder, with closer wrong options.', 'BETTER WRONG OPTIONS': 'Make the wrong options more plausible without making them right.', 'IN 中文': 'Translate every question, option and explanation into Simplified Chinese.' };

function renderQuestion(q) {
  const idx = q ? questions.indexOf(q) + 1 : questions.length + 1;
  const v = q || { text: '', options: ['', '', '', ''], answer: 0, difficulty: 'schooler', whyNot: '' };
  root.innerHTML = `<form class="editor-inner" id="q-form" data-id="${q?.id || ''}">
<div class="editor-top"><button type="button" class="quiet back" data-ed="list" aria-label="Back">←</button><span class="study-kicker">◈ QUESTION ${idx} OF ${questions.length + (q ? 0 : 1)}</span></div>
<label for="q-text" class="muted small-label">QUESTION</label><textarea id="q-text" class="field" maxlength="600" required>${escape(v.text)}</textarea>
<p class="rule">OPTIONS · TAP A LETTER TO MARK THE RIGHT ONE</p>
<ul class="opt-edit">${v.options.map((o, i) => `<li><button type="button" role="radio" aria-checked="${v.answer === i}" data-right="${i}" aria-label="Mark ${LETTERS[i]} as the right answer">${LETTERS[i]}</button><label class="sr-only" for="o${i}">Option ${LETTERS[i]}</label><input id="o${i}" class="field" value="${escape(o)}" maxlength="240" required>${v.answer === i ? '<span class="right-tag">RIGHT</span>' : ''}</li>`).join('')}</ul>
<p class="rule">DIFFICULTY · HOW DEEP IT SINKS</p>
<div class="chips wrap">${STUDY_TIERS.map(t => `<button type="button" class="chip" data-tier="${t}" aria-pressed="${v.difficulty === t}">${TIER_LABEL[t].toUpperCase()}</button>`).join('')}</div>
<label for="q-why" class="muted small-label">WHY NOT THE OTHERS</label><textarea id="q-why" class="field" maxlength="600">${escape(v.whyNot || '')}</textarea>
${q?.quote ? `<p class="muted source-line"><span>SOURCE</span> “${escape(q.quote)}”</p>` : ''}
<p class="upload-status" id="q-status" role="status"></p>
<div class="editor-actions">${q ? '<button type="button" class="quiet danger" data-remove="' + q.id + '">DELETE</button>' : ''}<button class="begin-btn" type="submit">SAVE ✓</button></div><p class="muted small-label">Saving restarts this question’s mastery.</p></form>`;
  root.scrollTop = 0;
}
function renderRevision() {
  const accepted = revision.changes.filter(c => c.keep).length;
  const show = c => c.action === 'delete' ? '<i>deleted</i>' : `${math(c.after.text)}<small>${c.after.options.map((o, i) => `${i === c.after.answer ? '<b>' : ''}${LETTERS[i]} ${math(o)}${i === c.after.answer ? '</b>' : ''}`).join(' · ')} · ${TIER_LABEL[c.after.difficulty]}</small>`;
  root.innerHTML = `<div class="editor-inner"><div class="editor-top"><button class="quiet back" data-ed="list" aria-label="Back to deck">←</button><span class="study-kicker">◈ AI REVISION</span></div>
<blockquote class="ask-quote">“${escape(revision.instruction)}”</blockquote>
<div class="rev-meta"><span>${revision.changes.length} changes proposed</span><span class="muted">AI edits today: ${revision.used} of ${revision.limit}</span></div>
<p class="rule">TAP ✓ OR ✕ ON EACH CHANGE</p>
<div class="rev-list">${revision.changes.map(c => `<article class="rev ${c.keep ? 'kept' : 'dropped'}"><div class="rev-head"><span class="rev-kind">${c.action.toUpperCase()}</span><span class="muted">${escape(c.reason || '')}</span><span class="rev-btns"><button data-keep="${c.id}" aria-pressed="${c.keep}" aria-label="Accept change">✓</button><button data-drop="${c.id}" aria-pressed="${!c.keep}" aria-label="Reject change">✕</button></span></div>${c.before ? `<p class="before">${math(c.before.text)}</p>` : ''}<p class="after">${show(c)}</p></article>`).join('') || '<p class="muted">No changes were proposed. Try a more specific instruction.</p>'}</div>
<p class="muted">Changed questions restart their mastery. Nothing changes until you apply.</p>
<div class="editor-actions"><button class="quiet" data-ed="list">DISCARD</button><button class="begin-btn" data-ed="apply" ${accepted ? '' : 'disabled'}>APPLY ${accepted} ✓</button></div></div>`;
  root.scrollTop = 0;
}
async function preview(instruction, questionIds) {
  const status = $('ai-status') || $('q-status');
  if (status) { status.dataset.tone = ''; status.textContent = 'the AI is reading your deck…'; }
  try {
    revision = await api('study/revise', { deckId: deck.id, instruction, questionIds }, 120000);
    revision.changes.forEach(c => c.keep = true);
    track('Study Deck Revised', { changes: revision.changes.length });
    renderRevision();
  } catch (e) { if (status) { status.dataset.tone = 'error'; status.textContent = e.message; } }
}
async function refresh() { const data = await api('study/deck?id=' + encodeURIComponent(deck.id)); deck = data.deck; questions = data.questions; }

root.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  const ed = t.dataset.ed;
  if (ed === 'close') close();
  if (ed === 'list') { revision = null; await refresh(); renderList(); }
  if (ed === 'delete-deck') $('delete-deck-text').textContent = `${deck.total} questions and ${deck.mastered} mastered go with it. Buddies you unlocked stay. This cannot be undone.`, $('delete-deck-title').textContent = `Delete “${deck.title}”?`, $('delete-deck-dialog').showModal();
  if (ed === 'undo' && undo) { await api('study/question/delete', { id: undo.id, restore: true }); undo = null; await refresh(); renderList(); }
  if (ed === 'undo-revision' && lastApplied) { await api('study/revise/undo', { revisionId: lastApplied.id }); lastApplied = null; await refresh(); renderList(); }
  if (ed === 'preview') { const text = $('ai-ask').value.trim(); if (text) await preview(text); else { $('ai-status').dataset.tone = 'error'; $('ai-status').textContent = 'Say what to change first.'; } }
  if (ed === 'apply' && revision) {
    t.disabled = true;
    try { const accept = revision.changes.filter(c => c.keep).map(c => c.id); const r = await api('study/revise/apply', { revisionId: revision.revisionId, accept }); lastApplied = { id: revision.revisionId, count: r.applied }; revision = null; await refresh(); renderList(); }
    catch (err) { t.disabled = false; alert(err.message); }
  }
  if (t.dataset.filter) { filter = t.dataset.filter; renderList(); }
  if (t.dataset.ask) { $('ai-ask').value = ASKS[t.dataset.ask] || t.dataset.ask; $('ai-ask').focus(); }
  if (t.dataset.askOne) { const id = $('q-form').dataset.id; await preview({ CLEARER: 'Make this question clearer.', HARDER: 'Make this question harder.', EASIER: 'Make this question easier.', 'BETTER WRONG OPTIONS': 'Give this question more plausible wrong options.' }[t.dataset.askOne], [id]); }
  if (t.dataset.edit) renderQuestion(t.dataset.edit === 'new' ? null : questions.find(q => q.id === t.dataset.edit));
  if (t.dataset.remove) { const q = questions.find(x => x.id === t.dataset.remove); await api('study/question/delete', { id: q.id }); undo = q; questions = questions.filter(x => x.id !== q.id); renderList(); }
  if (t.dataset.right) { root.querySelectorAll('[data-right]').forEach(b => { b.setAttribute('aria-checked', String(b === t)); b.parentElement.querySelector('.right-tag')?.remove(); }); t.parentElement.insertAdjacentHTML('beforeend', '<span class="right-tag">RIGHT</span>'); }
  if (t.dataset.tier) root.querySelectorAll('[data-tier]').forEach(b => b.setAttribute('aria-pressed', String(b === t)));
  if (t.dataset.keep || t.dataset.drop) { const c = revision.changes.find(x => x.id === (t.dataset.keep || t.dataset.drop)); c.keep = !!t.dataset.keep; renderRevision(); }
});
root.addEventListener('change', async e => { if (e.target.id === 'deck-title' && e.target.value.trim()) { const r = await api('study/deck/rename', { deckId: deck.id, title: e.target.value }); deck = r.deck; } });
root.addEventListener('submit', async e => {
  if (e.target.id !== 'q-form') return; e.preventDefault();
  const form = e.target, answer = Number(form.querySelector('[data-right][aria-checked=true]')?.dataset.right ?? -1);
  const body = { deckId: deck.id, id: form.dataset.id || undefined, text: $('q-text').value, options: [0, 1, 2, 3].map(i => $('o' + i).value), answer, difficulty: form.querySelector('[data-tier][aria-pressed=true]')?.dataset.tier || 'schooler', whyNot: $('q-why').value };
  try { await api('study/question/save', body); track('Study Question Edited'); await refresh(); renderList(); }
  catch (err) { $('q-status').dataset.tone = 'error'; $('q-status').textContent = err.message; }
});

const dialog = document.createElement('dialog');
dialog.id = 'delete-deck-dialog'; dialog.className = 'panel';
dialog.innerHTML = `<p class="eyebrow pink">DELETE DECK</p><p class="panel-title" id="delete-deck-title" role="heading" aria-level="2"></p><p class="muted" id="delete-deck-text"></p><div class="editor-actions"><button class="quiet" data-close>KEEP</button><button class="quiet danger-fill" id="confirm-delete-deck">DELETE</button></div>`;
document.body.append(dialog);
dialog.addEventListener('click', async e => {
  if (e.target.closest('[data-close]')) dialog.close();
  if (e.target.id === 'confirm-delete-deck') { await api('study/deck/delete', { deckId: deck.id }); dialog.close(); close(); }
});

hooks.deckActions.unshift(d => d.status === 'ready' || d.total ? `<button class="quiet subtle" data-open-editor="${d.id}">EDIT ✎</button>` : '');
document.addEventListener('click', e => { const b = e.target.closest('[data-open-editor]'); if (b) void open(b.dataset.openEditor); });
hooks.actions.edit = () => { const r = hooks.app.run(); if (r) { void hooks.app.exitGame().then(() => open(r.deckId)); } };
hooks.openEditor = open;
