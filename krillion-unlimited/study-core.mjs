// Shared Study Dive client utilities and the extension points feature modules register into.
export { track } from './analytics.mjs';
export const $ = id => document.getElementById(id);
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const runtime = JSON.parse(document.getElementById('runtime-config').textContent);
export const testMode = runtime.local && new URLSearchParams(location.search).has('test');
export const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
export const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage can be unavailable */ } };
export {studyApi as api} from './offline-study.mjs';
// Feature modules fill these in before study.mjs boots.
export const hooks = { upload: null, paywall: null, renderBlocks: null, renderMath: null, countChanged: null, afterDecks: [], deckActions: [], resultsExtras: [], boot: [], actions: {} };
