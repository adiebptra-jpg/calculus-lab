// Trigonometry view: known values with sliders on the left, the triangle
// drawn to scale on the right. Everything recalculates while typing.
import {app, $, el, fill, svgEl, t, errorBox, fillSelect, debounce} from '../context.js';
import {scheduleSave} from '../save.js';
import {runTrig, TRIANGLE_CASES} from '../../app/workspaces/trig.js';
import {triangleDiagram, sliderRange} from '../../app/triangle-diagram.js';

const ws = () => app.state.project.workspaces.trig;
let solution = 0; // which SSA solution is drawn (view-only, not saved)

export function calculate() {
  app.results.trig = runTrig(ws());
  rerender();
}
const calculateSoon = debounce(calculate, 150);

export function rerender() {
  renderResult();
  draw();
}

function renderResult() {
  const r = app.results.trig;
  if (!r) return;
  const box = $('trResult');
  if (!r.ok) return errorBox(box, r.error);
  const unit = r.angleUnit === 'rad' ? ' rad' : '°';
  solution = Math.min(solution, r.solutions.length - 1);
  const note = t('mx.stepsNote');
  fill(box,
    r.solutions.length > 1 ? el('p', {class: 'detail', textContent: t('tr.ambiguous', {count: r.solutions.length})}) : null,
    ...r.solutions.map((s, i) =>
      el('div', {},
        r.solutions.length > 1 ? el('b', {textContent: t('tr.solution', {n: i + 1})}) : null,
        el('div', {class: 'line formula', textContent: `a ≈ ${s.sides.a}   b ≈ ${s.sides.b}   c ≈ ${s.sides.c}`}),
        el('div', {class: 'line formula', textContent: `A ≈ ${s.angles.A}${unit}   B ≈ ${s.angles.B}${unit}   C ≈ ${s.angles.C}${unit}`}),
        el('details', {}, el('summary', {textContent: t('tr.steps')}),
          note ? el('p', {class: 'detail', textContent: note}) : null,
          el('ol', {}, ...s.steps.map((st) => el('li', {}, el('div', {textContent: st.title}), el('code', {textContent: st.latex}), st.note ? el('p', {class: 'detail', textContent: st.note}) : null)))),
      ),
    ),
  );
}

/** The triangle drawn to scale. */
export function draw() {
  const svg = $('trDiagram');
  const message = $('trDiagramMessage');
  const r = app.results.trig;
  if (!r?.ok) {
    fill(svg);
    fill($('trSolutions'));
    message.hidden = false;
    message.textContent = t('tr.invalid');
    return;
  }
  message.hidden = true;
  const unit = r.angleUnit;
  const chosen = r.solutions[solution] ?? r.solutions[0];
  fill($('trSolutions'), ...(r.solutions.length > 1 ? r.solutions.map((_, i) => {
    const b = el('button', {type: 'button', class: 'solution', textContent: t('tr.solution', {n: i + 1}), 'aria-pressed': String(i === solution)});
    b.addEventListener('click', () => { solution = i; draw(); });
    return b;
  }) : []));
  const d = triangleDiagram(chosen.triangle, unit);
  const nodes = [svgEl('polygon', {class: 'tri-outline', points: d.outline.map((p) => p.join(',')).join(' ')})];
  for (const k of ['A', 'B', 'C']) {
    const v = d.vertices[k];
    nodes.push(svgEl('path', {class: 'tri-arc', d: v.arc}));
    nodes.push(svgEl('text', {class: 'tri-vertex', x: v.label[0], y: v.label[1]}, k));
    nodes.push(svgEl('text', {class: 'tri-angle', x: v.valueLabel[0], y: v.valueLabel[1]}, `${chosen.angles[k]}${unit === 'rad' ? '' : '°'}`));
  }
  for (const k of ['a', 'b', 'c']) {
    const s = d.sides[k];
    nodes.push(svgEl('text', {class: 'tri-side', x: s.label[0], y: s.label[1]}, `${k} = ${chosen.sides[k]}`));
  }
  fill(svg, ...nodes);
}

export function renderFields() {
  const tr = ws();
  const config = TRIANGLE_CASES[tr.caseId];
  const unit = tr.angleUnit === 'rad' ? 'rad' : '°';
  fill($('trFields'), ...(config?.fields ?? []).map((k) => {
    const isAngle = k === k.toUpperCase();
    const label = isAngle ? t('tr.angleField', {name: k, unit}) : t('tr.sideField', {name: k});
    const input = el('input', {id: `trField${k}`, value: tr.raw[k] ?? '', maxLength: 120, placeholder: isAngle && unit === 'rad' ? t('tr.radPlaceholder') : ''});
    const numeric = Number(String(tr.raw[k] ?? '').replace(',', '.'));
    const range = sliderRange(k, numeric, {angleUnit: tr.angleUnit, rightTriangle: config.type === 'right'});
    const slider = el('input', {type: 'range', min: range.min, max: range.max, step: range.step, 'aria-label': t('tr.adjust', {name: label})});
    slider.value = Number.isFinite(numeric) ? String(numeric) : String(range.min);
    const set = (value) => {
      app.state.update('trig', (s) => ({...s, raw: {...s.raw, [k]: value}}));
      solution = 0;
      scheduleSave();
      calculateSoon();
    };
    input.addEventListener('input', (e) => {
      const v = Number(e.target.value.replace(',', '.'));
      if (Number.isFinite(v)) slider.value = String(v);
      set(e.target.value);
    });
    slider.addEventListener('input', (e) => {
      const v = String(Number(Number(e.target.value).toPrecision(6)));
      input.value = v;
      set(v);
    });
    return el('div', {class: 'trig-field'}, el('label', {htmlFor: `trField${k}`, textContent: label}), input, slider);
  }));
}

export function fillInputs() {
  solution = 0;
  $('trCase').value = ws().caseId;
  $('trUnit').value = ws().angleUnit;
  renderFields();
}

export function relabel() {
  fillSelect($('trCase'), Object.keys(TRIANGLE_CASES).map((id) => [id, t('tr.case.' + id)]));
  if (app.state) renderFields();
}

export function check() {}

export function wire() {
  $('trCase').addEventListener('change', (e) => {
    const config = TRIANGLE_CASES[e.target.value];
    app.state.update('trig', (s) => ({...s, caseId: e.target.value, raw: Object.fromEntries(config.fields.map((k) => [k, String(config.defaults[k])]))}));
    solution = 0;
    scheduleSave();
    renderFields();
    calculate();
  });
  $('trUnit').addEventListener('change', (e) => {
    const unit = e.target.value;
    // Convert the known angles so the triangle stays the same.
    app.state.update('trig', (s) => {
      const raw = {...s.raw};
      for (const k of TRIANGLE_CASES[s.caseId].fields) {
        if (k !== k.toUpperCase()) continue;
        const current = app.results.trig?.ok ? app.results.trig.solutions[0].triangle[k] : NaN;
        if (Number.isFinite(current)) raw[k] = String(Number((unit === 'rad' ? (current * Math.PI) / 180 : (current * 180) / Math.PI).toPrecision(6)));
      }
      return {...s, angleUnit: unit, raw};
    });
    scheduleSave();
    renderFields();
    calculate();
  });
  $('trSolve').addEventListener('click', calculate);
  new ResizeObserver(() => draw()).observe($('trDiagram'));
}

export const show = draw;
