// Trigonometry view. Left: triangle type, known values with sliders.
// Middle: the triangle drawn to scale and the computed values.
// Right: the solution steps. Everything recalculates while typing.
import {app, $, el, fill, svgEl, t, errorBox, fillSelect, debounce} from '../context.js';
import {resultCard, stepCard, refreshSegments} from '../parts.js';
import {latexToText, roundNumbers} from '../../app/format.js';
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
  if (!r.ok) {
    fill($('trSteps'));
    return errorBox(box, r.error);
  }
  const unit = r.angleUnit === 'rad' ? ' rad' : '°';
  solution = Math.min(solution, r.solutions.length - 1);
  const s = r.solutions[solution];
  // Cards show what was solved for; the known values are already on the left.
  const known = TRIANGLE_CASES[ws().caseId]?.fields ?? [];
  const cards = [];
  for (const k of ['a', 'b', 'c']) if (!known.includes(k)) cards.push(resultCard(t('tr.sideField', {name: k}), `≈ ${roundNumbers(s.sides[k])}`));
  for (const k of ['A', 'B', 'C']) if (!known.includes(k)) cards.push(resultCard(t('tr.angleName', {name: k}), `≈ ${roundNumbers(s.angles[k])}${unit}`));
  fill(box, ...cards);
  const note = t('mx.stepsNote');
  fill($('trSteps'), ...s.steps.map((st, i) => stepCard(i + 1, st.title, latexToText(st.latex), [i === 0 ? note : '', st.note ?? ''].filter(Boolean).join(' '))));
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
  fill($('trSolutions'), ...(r.solutions.length > 1 ? [
    el('span', {class: 'hint', textContent: t('tr.ambiguous', {count: r.solutions.length})}),
    ...r.solutions.map((_, i) => {
      const b = el('button', {type: 'button', class: 'solution', textContent: t('tr.solution', {n: i + 1}), 'aria-pressed': String(i === solution)});
      b.addEventListener('click', () => { solution = i; rerender(); });
      return b;
    }),
  ] : []));
  const d = triangleDiagram(chosen.triangle, unit);
  const known = (k) => (TRIANGLE_CASES[ws().caseId]?.fields ?? []).includes(k);
  const nodes = [svgEl('polygon', {class: 'tri-outline', points: d.outline.map((p) => p.join(',')).join(' ')})];
  for (const k of ['A', 'B', 'C']) {
    const v = d.vertices[k];
    nodes.push(svgEl('path', {class: 'tri-arc', d: v.arc}));
    nodes.push(svgEl('text', {class: 'tri-vertex', x: v.label[0], y: v.label[1]}, k));
    nodes.push(svgEl('text', {class: 'tri-angle', x: v.valueLabel[0], y: v.valueLabel[1]}, `${roundNumbers(chosen.angles[k], 2)}${unit === 'rad' ? '' : '°'}`));
  }
  for (const k of ['a', 'b', 'c']) {
    const s = d.sides[k];
    nodes.push(svgEl('text', {class: 'tri-side', x: s.label[0], y: s.label[1]}, `${k} ${known(k) ? '=' : '≈'} ${roundNumbers(chosen.sides[k])}`));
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
    const input = el('input', {id: `trField${k}`, 'data-math': '', value: tr.raw[k] ?? '', maxLength: 120, placeholder: isAngle && unit === 'rad' ? t('tr.radPlaceholder') : ''});
    const numeric = Number(String(tr.raw[k] ?? '').replace(',', '.'));
    const range = sliderRange(k, numeric, {angleUnit: tr.angleUnit, rightTriangle: config.type === 'right'});
    const slider = el('input', {type: 'range', min: range.min, max: range.max, step: range.step, 'aria-label': t('tr.adjust', {name: label})});
    slider.value = Number.isFinite(numeric) ? String(numeric) : String(range.min);
    // The part left of the knob is filled with the accent colour (Figma: Trig/Field).
    const paint = () => slider.style.setProperty('--fill', `${((Number(slider.value) - range.min) / (range.max - range.min)) * 100}%`);
    paint();
    const set = (value) => {
      app.state.update('trig', (s) => ({...s, raw: {...s.raw, [k]: value}}));
      solution = 0;
      scheduleSave();
      calculateSoon();
    };
    input.addEventListener('input', (e) => {
      const v = Number(e.target.value.replace(',', '.'));
      if (Number.isFinite(v)) slider.value = String(v);
      paint();
      set(e.target.value);
    });
    slider.addEventListener('input', (e) => {
      const v = String(Number(Number(e.target.value).toPrecision(6)));
      input.value = v;
      paint();
      set(v);
    });
    return el('div', {class: 'trig-field'},
      el('label', {class: 'field-label', htmlFor: `trField${k}`, textContent: isAngle ? t('tr.angleName', {name: k}) : label}),
      el('div', {class: 'unit-input'}, input, el('span', {class: 'unit', textContent: isAngle ? unit : t('tr.units')})),
      slider);
  }));
}

const typeOf = (caseId) => (TRIANGLE_CASES[caseId]?.type === 'right' ? 'right' : 'general');

/** Right-angled / general switch; the case list shows only that type. */
function renderType() {
  const current = typeOf(ws().caseId);
  fill($('trType'), ...['right', 'general'].map((type) => {
    const b = el('button', {type: 'button', textContent: t(`tr.type.${type}`), 'aria-pressed': String(type === current)});
    b.addEventListener('click', () => {
      if (type === current) return;
      const first = Object.keys(TRIANGLE_CASES).find((id) => typeOf(id) === type);
      setCase(first);
    });
    return b;
  }));
  fillSelect($('trCase'), Object.keys(TRIANGLE_CASES).filter((id) => typeOf(id) === current).map((id) => [id, t('tr.case.' + id)]));
  $('trCase').value = ws().caseId;
}

function setCase(caseId) {
  const config = TRIANGLE_CASES[caseId];
  app.state.update('trig', (s) => ({...s, caseId, raw: Object.fromEntries(config.fields.map((k) => [k, String(config.defaults[k])]))}));
  solution = 0;
  scheduleSave();
  renderType();
  renderFields();
  calculate();
}

export function fillInputs() {
  solution = 0;
  renderType();
  $('trUnit').value = ws().angleUnit;
  renderFields();
}

export function relabel() {
  if (!app.state) return;
  renderType();
  renderFields();
}

export function check() {}

export function wire() {
  $('trCase').addEventListener('change', (e) => setCase(e.target.value));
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
    refreshSegments($('ws-trig'));
    calculate();
  });
  new ResizeObserver(() => draw()).observe($('trDiagram'));
}

export const show = draw;
