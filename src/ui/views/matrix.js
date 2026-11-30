// Matrices view: A and B grids, operation, exact result with steps.
import {app, $, el, fill, t, errorBox, fillSelect} from '../context.js';
import {scheduleSave} from '../save.js';
import {runMatrix, resizeMatrix, MATRIX_OPERATIONS, NEEDS_B} from '../../app/workspaces/matrix.js';

const ws = () => app.state.project.workspaces.matrix;

export function calculate() {
  app.results.matrix = runMatrix(ws());
  rerender();
}

function table(rows) {
  return el('table', {class: 'matrix'}, ...rows.map((r) => el('tr', {}, ...r.map((v) => el('td', {textContent: v})))));
}

export function rerender() {
  const r = app.results.matrix;
  if (!r) return;
  const box = $('mxResult');
  if (!r.ok) return errorBox(box, r.error);
  const note = t('mx.stepsNote');
  fill(box,
    el('div', {class: 'line'}, el('b', {textContent: t(r.title)}), r.scalar !== undefined ? el('span', {class: 'formula', textContent: '= ' + r.scalar}) : null),
    r.matrix ? table(r.matrix) : null,
    el('p', {class: 'detail', textContent: t(r.note)}),
    el('details', {}, el('summary', {textContent: t('mx.steps', {count: r.steps.length})}),
      note ? el('p', {class: 'detail', textContent: note}) : null,
      el('ol', {}, ...r.steps.map((s) => el('li', {}, el('div', {textContent: s.title}), s.detail ? el('p', {class: 'detail', textContent: s.detail}) : null, s.matrix ? table(s.matrix) : null)))),
  );
}

export function renderInputs() {
  const m = ws();
  for (const name of ['a', 'b']) {
    const upper = name.toUpperCase();
    const matrix = m[name];
    $(`mx${upper}Rows`).value = matrix.length;
    $(`mx${upper}Cols`).value = matrix[0].length;
    const grid = $(`mx${upper}`);
    grid.style.gridTemplateColumns = `repeat(${matrix[0].length}, auto)`;
    fill(grid, ...matrix.flatMap((row, i) =>
      row.map((cell, j) => el('input', {
        value: cell,
        'aria-label': t('mx.cellAria', {name: upper, row: i + 1, col: j + 1}),
        maxLength: 60,
        oninput: (e) => {
          app.state.update('matrix', (mx) => { mx[name][i][j] = e.target.value; return mx; });
          scheduleSave();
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
  });
  for (const name of ['a', 'b']) {
    const upper = name.toUpperCase();
    for (const dim of ['Rows', 'Cols']) {
      $(`mx${upper}${dim}`).addEventListener('change', () => {
        app.state.update('matrix', (m) => ({...m, [name]: resizeMatrix(m[name], Number($(`mx${upper}Rows`).value), Number($(`mx${upper}Cols`).value))}));
        scheduleSave();
        renderInputs();
      });
    }
  }
  $('mxCalculate').addEventListener('click', calculate);
}

export function show() {}
