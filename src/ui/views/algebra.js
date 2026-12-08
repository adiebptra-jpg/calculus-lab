// Algebra view. Left: expression, operation and the formula keypad.
// Middle: the simplified result, large, with its conditions.
// Right: the solution steps. The result updates while typing.
import {app, $, el, fill, t, errorBox, debounce} from '../context.js';
import {scheduleSave} from '../save.js';
import {runAlgebra, validateAlgebra} from '../../app/workspaces/algebra.js';
import {stepCard, resultCard, buildKeypad} from '../parts.js';
import {pretty} from '../../app/format.js';
import {renderMath, bindPreview, fitFormulas, keepFitted} from '../math-view.js';

let updatePreview = () => {};

const ws = () => app.state.project.workspaces.algebra;

export function calculate() {
  app.results.algebra = runAlgebra(ws());
  rerender();
}
const calculateSoon = debounce(() => !validateAlgebra(ws()) && calculate(), 400);

export function rerender() {
  const r = app.results.algebra;
  if (!r) return;
  const box = $('algResult');
  const steps = $('algSteps');
  $('algStepsEmpty').hidden = r.ok;
  if (!r.ok) {
    fill(steps);
    fill($('algCards'));
    return errorBox(box, r.error);
  }
  const conditions = r.conditions.map((c) => `${pretty(c)} ≠ 0`).join(', ');
  fill(box,
    el('div', {class: 'big-result'},
      el('p', {class: 'original'}, renderMath(ws().expression)),
      el('p', {class: 'equals', textContent: '=', 'aria-hidden': 'true'}),
      el('p', {class: 'answer'}, renderMath(r.result)),
      conditions ? el('span', {class: 'chip', textContent: t('alg.validFor', {conditions})}) : null,
      r.hasFunctions ? el('p', {class: 'hint', textContent: t('alg.functionsKept')}) : null,
    ),
  );
  fitFormulas(box); // long results shrink to fit instead of being cut off at the sides
  fill($('algCards'),
    resultCard(t('alg.result'), pretty(r.result)),
    conditions ? resultCard(t('alg.conditions'), conditions) : null,
    resultCard(t('alg.stepCount'), String(r.steps.length)),
  );
  fill(steps, ...r.steps.map((s, i) => stepCard(i + 1, t({core: s.title}), pretty(s.source))));
}

export function check() {
  const problem = validateAlgebra(ws());
  $('algInputError').textContent = problem ? t(problem) : '';
  $('algExpression').setAttribute('aria-invalid', String(!!problem));
}
const checkSoon = debounce(check, 500);

export function fillInputs() {
  $('algExpression').value = ws().expression;
  updatePreview();
}

export function relabel() {
  buildKeypad($('algKeypad'), () => $('algExpression'));
}

export function wire() {
  updatePreview = bindPreview($('algExpression'), $('algPreview'));
  keepFitted($('algResult'));
  $('algExpression').addEventListener('input', (e) => {
    app.state.update('algebra', (w) => ({...w, expression: e.target.value}));
    scheduleSave();
    checkSoon();
    calculateSoon();
  });
  $('algExpression').addEventListener('keydown', (e) => e.key === 'Enter' && calculate());
}

export function show() {}
