// Shared building blocks for the UI modules: DOM helpers, viewer
// preferences, translation and the app-wide state holder. Every other UI
// file imports from here; this file imports only from src/app.
import {createTranslator, DEFAULT_LANGUAGE} from '../app/i18n/index.js';
export {msg} from '../app/i18n/index.js';

/** The narrow bridge from electron/preload.cjs (undefined outside Electron). */
export const api = window.calculusLab;

// ---------------------------------------------------------------- DOM helpers
// Safety rule (SAFE-03): never use innerHTML. Text goes in with textContent.
export const $ = (id) => document.getElementById(id);
const present = (nodes) => nodes.filter((n) => n !== null && n !== undefined && n !== false);

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...present(children));
  return node;
}
/** replaceChildren that skips empty slots (so "null" never appears as text). */
export const fill = (box, ...nodes) => box.replaceChildren(...present(nodes));

const SVG = 'http://www.w3.org/2000/svg';
export function svgEl(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Rebuild a <select>, keeping the current choice. */
export function fillSelect(select, entries) {
  const current = select.value;
  fill(select, ...entries.map(([value, label]) => el('option', {value, textContent: label})));
  if (current) select.value = current;
}

// ---------------------------------------------------------------- preferences
// Language, theme and menu position belong to the viewer, not to a project.
export const prefs = {
  get(key, fallback) { try { return localStorage.getItem('calculus-lab.' + key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem('calculus-lab.' + key, value); } catch { /* storage unavailable */ } },
};

// ---------------------------------------------------------------- app state
/**
 * One place for everything the UI modules share at run time.
 * - state:   the open project (src/app/state.js)
 * - info:    app/engine versions and the projects folder
 * - results: last result per workspace, kept so a language switch can
 *            re-render without recalculating
 */
export const app = {
  state: null,
  info: null,
  fileMenu: null,
  translator: createTranslator(prefs.get('language', DEFAULT_LANGUAGE)),
  results: {functions: null, intersections: null, algebra: null, matrix: null, trig: null},
  lastStatus: null,
};

export const t = (message, params) => app.translator.t(message, params);

/** Errors from the main process arrive as "Error invoking remote method 'x': Error: …". */
export const apiError = (e) => ({core: String(e?.message ?? e).replace(/^Error invoking remote method '[^']+': (?:\w*Error: )?/, '')});

/** Status line in the header; remembered so it can be re-translated. */
export function status(message, isError = false) {
  app.lastStatus = {message, isError};
  $('saveStatus').textContent = t(message);
  $('saveStatus').style.color = isError ? 'var(--error)' : '';
}

export const errorBox = (box, error) => fill(box, el('p', {class: 'error', textContent: t(error)}));

/** Small debounce helper: run `fn` once input has paused for `ms`. */
export function debounce(fn, ms) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
