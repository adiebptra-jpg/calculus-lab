// Matrices view. Left: operation and the A (and B) grids.
// Middle: the exact result, large. Right: the steps. Updates while typing.
import {app, $, el, fill, t, errorBox, fillSelect, debounce} from '../context.js';
import {scheduleSave} from '../save.js';
import {runMatrix, resizeMatrix, MATRIX_OPERATIONS, NEEDS_B} from '../../app/workspaces/matrix.js';
import {stepCard} from '../parts.js';
import {pretty} from '../../app/format.js';
import {coreMessage} from '../../app/i18n/core-messages.js';

const ws = () => app.state.project.workspaces.matrix;

export function calculate() {
  app.results.matrix = runMatrix(ws());
  rerender();
}
const calculateSoon = debounce(calculate, 350);

/** A matrix between brackets; `big` for the main result. */
function bracket(rows, big = false) {
  return el('table', {class: big ? 'matrix big' : 'matrix'}, ...rows.map((r) => el('tr', {}, ...r.map((v) => el('td', {textContent: pretty(v)})))));
}

export function rerender() {
  const r = app.results.matrix;
  if (!r) return;
  const box = $('mxResult');
  $('mxChip').textContent = r.ok ? t(r.title) : '';
  if (!r.ok) {
    fill($('mxSteps'));
    return errorBox(box, r.error);
  }
  fill(box,
    el('div', {class: 'big-result'},
      r.scalar !== undefined
        ? el('div', {class: 'det-line'}, el('span', {class: 'det-word', textContent: 'det'}), bracket(ws().a, true), el('span', {class: 'equals', textContent: '='}), el('span', {class: 'answer formula', textContent: pretty(r.scalar)}))
        : null,
      r.matrix ? bracket(r.matrix, true) : null,
      el('p', {class: 'hint', textContent: t(r.note)}),
    ),
  );
  // Engine steps are English; t({core}) translates the known sentences and keeps the maths as is.
  // A translated sentence is an explanation (grey note); anything else is maths (accent formula).
  const isSentence = (text) => coreMessage(text).key !== 'core.raw';
  fill($('mxSteps'), ...r.steps.map((s, i) => {
    const detail = s.detail ? t({core: s.detail}) : '';
    const sentence = s.detail && isSentence(s.detail);
    return stepCard(i + 1, pretty(t({core: s.title})), sentence ? '' : pretty(detail), sentence ? detail : '', s.matrix ? bracket(s.matrix) : null);
  }));
}

export function renderInputs() {
  const m = ws();
  for (const name of ['a', 'b']) {
    const upper = name.toUpperCase();
    const matrix = m[name];
    $(`mx${upper}Rows`).value = matrix.length;
    $(`mx${upper}Cols`).value = matrix[0].length;
    const grid = $(`mx${upper}`);
    grid.style.gridTemplateColumns = `repeat(${matrix[0].length}, minmax(0, 1fr))`;
    fill(grid, ...matrix.flatMap((row, i) =>
      row.map((cell, j) => el('input', {
        value: cell,
        'data-math': '',
        'aria-label': t('mx.cellAria', {name: upper, row: i + 1, col: j + 1}),
        maxLength: 60,
        oninput: (e) => {
          app.state.update('matrix', (mx) => { mx[name][i][j] = e.target.value; return mx; });
          scheduleSave();
          calculateSoon();
        },
      })),
    ));
  }
  $('mxBField').hidden = !NEEDS_B.includes(m.operation);
}

export function fillInputs() {
  $('mxOperation').value = ws().operation;
  renderInputs();
}

export function relabel() {
  fillSelect($('mxOperation'), MATRIX_OPERATIONS.map((op) => [op, t('mx.op.' + op)]));
  if (app.state) renderInputs();
}

export function check() {}

export function wire() {
  $('mxOperation').addEventListener('change', (e) => {
    app.state.update('matrix', (m) => ({...m, operation: e.target.value}));
    scheduleSave();
    renderInputs();
    calculate();
  });
  for (const name of ['a', 'b']) {
    const upper = name.toUpperCase();
    for (const dim of ['Rows', 'Cols']) {
      $(`mx${upper}${dim}`).addEventListener('change', () => {
        app.state.update('matrix', (m) => ({...m, [name]: resizeMatrix(m[name], Number($(`mx${upper}Rows`).value), Number($(`mx${upper}Cols`).value))}));
        scheduleSave();
        renderInputs();
        calculate();
      });
    }
  }
}

export function show() {}
