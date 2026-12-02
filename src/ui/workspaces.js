// The four workspace views behind one small interface, so the rest of the
// UI never needs to know which workspace it is talking to.
// Every view exports: fillInputs, calculate, rerender, check, relabel, wire, show.
import {app, $} from './context.js';
import {refreshSegments} from './parts.js';
import * as functions from './views/functions.js';
import * as algebra from './views/algebra.js';
import * as matrix from './views/matrix.js';
import * as trig from './views/trig.js';

export const views = {functions, algebra, matrix, trig};
export const WORKSPACE_NAMES = Object.keys(views);

export function showWorkspace(name) {
  for (const tab of document.querySelectorAll('[data-workspace]')) tab.setAttribute('aria-selected', String(tab.dataset.workspace === name));
  for (const ws of WORKSPACE_NAMES) $('ws-' + ws).hidden = ws !== name;
  views[name]?.show();
}

/** Put the open project's inputs into every view, then calculate everything. */
export function fillAll() {
  $('notes').value = app.state.project.notes;
  for (const view of Object.values(views)) view.fillInputs();
  for (const view of Object.values(views)) view.calculate(); // an opened project shows its results right away
  for (const view of Object.values(views)) view.check();
  refreshSegments();
  showWorkspace(app.state.project.activeWorkspace);
}

/** After a language switch: new labels, same results (no recalculation). */
export function relabelAll() {
  for (const view of Object.values(views)) view.relabel();
  if (!app.state) return;
  for (const view of Object.values(views)) {
    view.rerender();
    view.check();
  }
  views[app.state.project.activeWorkspace]?.show();
}

export function wireAll() {
  for (const view of Object.values(views)) view.wire();
}
