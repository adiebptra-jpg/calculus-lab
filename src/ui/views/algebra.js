// Algebra view: expression, result and conditions on the left; the solution
// steps in their own panel on the right.
import {app, $, el, fill, t, errorBox, debounce} from '../context.js';
import {scheduleSave} from '../save.js';
import {runAlgebra, validateAlgebra} from '../../app/workspaces/algebra.js';

const ws = () => app.state.project.workspaces.algebra;

export function calculate() {
  app.results.algebra = runAlgebra(ws());
  rerender();
}

export function rerender() {
  const r = app.results.algebra;
  if (!r) return;
  const box = $('algResult');
  const steps = $('algSteps');
  $('algStepsEmpty').hidden = r.ok;
  if (!r.ok) {
    fill(steps);
    return errorBox(box, r.error);
  }
  fill(box,
    el('div', {class: 'line'}, el('b', {textContent: t('alg.result')}), el('span', {class: 'formula', textContent: '= ' + r.result})),
    r.conditions.length ? el('p', {class: 'detail', textContent: t('alg.validWhere', {conditions: r.conditions.map((c) => `${c} ≠ 0`).join(', ')})}) : null,
    r.hasFunctions ? el('p', {class: 'detail', textContent: t('alg.functionsKept')}) : null,
  );
  fill(steps, ...r.steps.map((s) => el('li', {}, el('div', {class: 'step-title', textContent: t({core: s.title})}), el('div', {class: 'formula step-math', textContent: s.source}))));
}

export function check() {
  const problem = validateAlgebra(ws());
  $('algInputError').textContent = problem ? t(problem) : '';
  $('algExpression').setAttribute('aria-invalid', String(!!problem));
}
const checkSoon = debounce(check, 500);

export function fillInputs() {
  $('algExpression').value = ws().expression;
}

export function relabel() {}

export function wire() {
  $('algExpression').addEventListener('input', (e) => {
    app.state.update('algebra', (w) => ({...w, expression: e.target.value}));
    scheduleSave();
    checkSoon();
  });
  $('algSimplify').addEventListener('click', calculate);
  $('algExpression').addEventListener('keydown', (e) => e.key === 'Enter' && calculate());
}

export function show() {}
