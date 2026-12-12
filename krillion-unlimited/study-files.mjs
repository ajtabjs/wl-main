import {escape,hooks} from './study-core.mjs'; const KATEX='./vendor/katex/'; let katex=null;// ---------- figures, tables and math ----------
async function loadKatex() {
  if (katex) return katex;
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = KATEX + 'katex.min.css'; document.head.append(link);
  katex = (await import(KATEX + 'katex.mjs')).default;
  return katex;
}
const MATH = /\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$/g;
export const hasMath = text => /\\\(|\\\[|\$\$/.test(String(text || ''));
export function renderMath(text) {
  const src = String(text ?? '');
  if (!katex || !hasMath(src)) return escape(src);
  let out = '', last = 0;
  for (const m of src.matchAll(MATH)) {
    out += escape(src.slice(last, m.index)); last = m.index + m[0].length;
    const display = m[2] !== undefined || m[3] !== undefined;
    out += katex.renderToString(m[1] ?? m[2] ?? m[3], { displayMode: display, throwOnError: false, output: 'htmlAndMathml' });
  }
  return out + escape(src.slice(last));
}
hooks.renderMath = renderMath;
hooks.prepareRun = async run => {
  const texts = run.questions.flatMap(q => [q.text, ...q.options, q.table?.html || '']);
  if (texts.some(hasMath) || run.questions.some(q => q.figure?.kind === 'equation')) { try { await loadKatex(); } catch { /* plain text fallback */ } }
};
hooks.renderBlocks = q => {
  const parts = [];
  const f = q.figure;
  if (f?.kind === 'image') parts.push(`<figure><img src="${escape(f.src)}" alt="${escape(f.alt || 'Figure')}" loading="eager">${f.caption ? `<figcaption>${escape(f.caption)}</figcaption>` : ''}</figure>`);
  if (f?.kind === 'equation') parts.push(`<div class="prompt-eq">${renderMath(f.latex)}</div>`);
  const t = q.table;
  if (t?.html) parts.push(`<div class="prompt-table">${t.caption ? `<p class="muted">${escape(t.caption)}</p>` : ''}${t.html}</div>`);
  return parts.join('');
};
