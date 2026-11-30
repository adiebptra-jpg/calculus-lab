// Functions & Graphs view: curve list (f1…f6), operations on the active
// curve, intersections, and the 2D graph.
import {app, $, el, fill, t, errorBox, debounce} from '../context.js';
import {scheduleSave} from '../save.js';
import {runFunctions, plotCurves, validateCurve, runIntersections, MAX_CURVES} from '../../app/workspaces/functions.js';
import {samplePolylines, viewBounds, toScreen, gridTicks} from '../../app/graph.js';

// Curve styles: dash pattern + colour so curves differ without relying on colour alone.
const DASHES = [[], [10, 6], [2, 5], [12, 4, 2, 4], [16, 5, 4, 5], [5, 3]];
const swatchStyle = (i) => (i === 0 ? 'solid' : i === 2 ? 'dotted' : 'dashed');
const ws = () => app.state.project.workspaces.functions;

function update(change) {
  app.state.update('functions', change);
  scheduleSave();
}

// ---------------------------------------------------------------- calculate
export function calculate() {
  app.results.functions = runFunctions(ws());
  renderResult();
  calculateIntersections();
}
function calculateIntersections() {
  app.results.intersections = ws().intersections.show ? runIntersections(ws()) : null;
  renderIntersections();
  draw();
}

export function rerender() {
  if (app.results.functions) renderResult();
  renderIntersections();
}

function renderResult() {
  const result = app.results.functions;
  const box = $('fnResult');
  if (!result.ok) return errorBox(box, result.error);
  fill(box, ...result.lines.flatMap((l) => [
    el('div', {class: 'line'}, el('b', {textContent: t(l.label)}), el('span', {class: 'formula', textContent: `${l.approximate ? '≈' : '='} ${t(l.value)}`})),
    ...l.details.map((d) => el('p', {class: 'detail', textContent: t(d)})),
  ]));
}

function renderIntersections() {
  const r = app.results.intersections;
  const box = $('fnIntersections');
  if (!r) return fill(box);
  if (!r.ok) return errorBox(box, r.error);
  fill(box,
    el('p', {class: 'detail', textContent: t(r.summary)}),
    ...r.notes.map((n) => el('p', {class: 'detail', textContent: t(n)})),
    r.skipped.length ? el('p', {class: 'detail', textContent: t('fn.intersect.skipped', {names: r.skipped.join(', ')})}) : null,
    r.points.length ? el('ol', {}, ...r.points.map((p) => el('li', {class: 'formula', textContent: t('fn.intersect.point', {n: p.n, a: p.a, b: p.b, x: p.xText, y: p.yText})}))) : null,
  );
}

// ---------------------------------------------------------------- input checks
export function check() {
  const f = ws();
  f.curves.forEach((_, i) => {
    const problem = validateCurve(f, i);
    const box = $(`fnCurveError${i}`);
    if (box) box.textContent = problem ? t(problem) : '';
    $(`fnCurve${i}`)?.setAttribute('aria-invalid', String(!!problem));
  });
}
const checkSoon = debounce(check, 500);

// ---------------------------------------------------------------- curve list
/** Mark curve i as active without rebuilding the list (keeps the caret where it is). */
function setActive(i) {
  if (ws().active === i) return;
  update((w) => ({...w, active: i}));
  document.querySelectorAll('#fnCurves .curve').forEach((row, k) => row.classList.toggle('active', k === i));
  document.querySelectorAll('#fnCurves .curve-name').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  $('fnOperationFor').textContent = t('fn.operationFor', {name: `f${i + 1}`});
  calculate();
}

export function renderCurves() {
  const f = ws();
  const focusedId = document.activeElement?.id;
  fill($('fnCurves'), ...f.curves.map((curve, i) => {
    const name = `f${i + 1}`;
    const select = el('button', {type: 'button', class: 'curve-name', textContent: `${name}(x)`, 'aria-pressed': String(i === f.active), title: t('fn.curves.select', {name}), 'aria-label': t('fn.curves.select', {name})});
    select.addEventListener('click', () => setActive(i));
    const input = el('input', {id: `fnCurve${i}`, class: 'expr', value: curve.expression, maxLength: 400, autocomplete: 'off', spellcheck: false, 'aria-label': `${name}(x)`, 'aria-describedby': `fnCurveError${i}`});
    input.addEventListener('input', (e) => {
      update((w) => { w.curves[i].expression = e.target.value; return w; });
      draw();
      checkSoon();
    });
    input.addEventListener('focus', () => setActive(i));
    input.addEventListener('keydown', (e) => e.key === 'Enter' && calculate());
    const remove = f.curves.length > 1
      ? el('button', {type: 'button', textContent: '×', title: t('fn.curves.remove', {name}), 'aria-label': t('fn.curves.remove', {name})})
      : null;
    remove?.addEventListener('click', () => {
      update((w) => {
        w.curves.splice(i, 1);
        w.active = Math.min(w.active > i ? w.active - 1 : w.active, w.curves.length - 1);
        return w;
      });
      renderCurves();
      calculate();
    });
    const bound = (key) => {
      const field = el('input', {id: `fnCurve${i}${key}`, value: curve[key], maxLength: 40, inputmode: 'decimal', 'aria-label': `${name} ${t(key === 'min' ? 'fn.curves.min' : 'fn.curves.max')}`, placeholder: key === 'min' ? '−∞' : '∞'});
      field.addEventListener('input', (e) => {
        update((w) => { w.curves[i][key] = e.target.value; return w; });
        draw();
        checkSoon();
      });
      return field;
    };
    const swatch = el('span', {class: 'swatch', 'aria-hidden': 'true'});
    swatch.style.borderTopStyle = swatchStyle(i);
    return el('div', {class: `curve${i === f.active ? ' active' : ''}`},
      el('div', {class: 'curve-head'}, select, input, remove),
      el('div', {class: 'curve-domain'}, swatch, el('span', {textContent: t('fn.curves.domain')}), bound('min'), el('span', {textContent: '≤ x ≤'}), bound('max')),
      el('p', {id: `fnCurveError${i}`, class: 'input-error', 'aria-live': 'polite'}),
    );
  }));
  $('fnAddCurve').disabled = f.curves.length >= MAX_CURVES;
  $('fnOperationFor').textContent = t('fn.operationFor', {name: `f${f.active + 1}`});
  if (focusedId) $(focusedId)?.focus();
  check();
}

function updateOperationFields() {
  const op = $('fnOperation').value;
  for (const row of document.querySelectorAll('#ws-functions [data-for]')) row.hidden = !row.dataset.for.split(' ').includes(op);
  $('fnIntersectRange').hidden = !ws().intersections.show;
}

// ---------------------------------------------------------------- graph
export function draw() {
  const canvas = $('graph');
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height || !app.state) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();
  const f = ws();
  const view = f.view;
  const b = viewBounds(view, width, height);
  const s = toScreen(b, width, height);
  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  ctx.strokeStyle = color('--grid');
  ctx.fillStyle = color('--muted');
  ctx.font = '11px system-ui';
  for (const x of gridTicks(b.xMin, b.xMax).ticks) {
    ctx.beginPath(); ctx.moveTo(s.x(x), 0); ctx.lineTo(s.x(x), height); ctx.stroke();
    ctx.fillText(String(+x.toPrecision(6)), s.x(x) + 3, Math.min(height - 4, Math.max(12, s.y(0) - 4)));
  }
  for (const y of gridTicks(b.yMin, b.yMax, 6).ticks) {
    ctx.beginPath(); ctx.moveTo(0, s.y(y)); ctx.lineTo(width, s.y(y)); ctx.stroke();
    if (y !== 0) ctx.fillText(String(+y.toPrecision(6)), Math.min(width - 30, Math.max(3, s.x(0) + 3)), s.y(y) - 3);
  }
  ctx.strokeStyle = color('--axis');
  ctx.beginPath(); ctx.moveTo(0, s.y(0)); ctx.lineTo(width, s.y(0)); ctx.moveTo(s.x(0), 0); ctx.lineTo(s.x(0), height); ctx.stroke();

  // Curves: the active one is drawn last and thickest.
  const {curves, reason} = plotCurves(f);
  const message = $('graphMessage');
  message.hidden = !reason;
  message.textContent = reason ? t(reason) : '';
  message.classList.toggle('problem', !!reason && reason.key !== 'graph.empty');
  const order = curves.filter((c) => c.f).sort((p, q) => (p.index === f.active) - (q.index === f.active));
  const palette = [color('--curve'), color('--accent')];
  for (const c of order) {
    ctx.strokeStyle = palette[c.index % 2];
    ctx.lineWidth = c.index === f.active ? 2.8 : 1.8;
    ctx.setLineDash(DASHES[c.index]);
    for (const line of samplePolylines(c.f, view, width, height)) {
      ctx.beginPath();
      line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  // Intersection markers P1, P2…
  const inter = app.results.intersections;
  if (f.intersections.show && inter?.ok) {
    ctx.fillStyle = color('--text');
    ctx.strokeStyle = color('--bg');
    ctx.lineWidth = 2;
    ctx.font = '600 12px system-ui';
    for (const p of inter.points) {
      const px = s.x(p.x), py = s.y(p.y);
      if (px < -10 || px > width + 10 || py < -10 || py > height + 10) continue;
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillText(`P${p.n}`, px + 8, py - 8);
    }
  }
  // Legend
  fill($('graphLegend'), ...curves.filter((c) => f.curves[c.index].expression.trim()).map((c) => {
    const sample = el('span', {class: 'swatch', 'aria-hidden': 'true'});
    sample.style.borderTopColor = palette[c.index % 2];
    sample.style.borderTopStyle = swatchStyle(c.index);
    return el('li', {}, sample, el('span', {class: 'formula', textContent: `f${c.index + 1}(x) = ${f.curves[c.index].expression}`}));
  }));
}

function changeView(change) {
  update((w) => ({...w, view: change(w.view)}));
  draw();
}

// ---------------------------------------------------------------- fill & wire
export function fillInputs() {
  const f = ws();
  $('fnAngle').value = f.angle;
  $('fnOperation').value = f.operation;
  $('fnX').value = f.inputs.x;
  $('fnA').value = f.inputs.a;
  $('fnB').value = f.inputs.b;
  $('fnPoint').value = f.inputs.point;
  $('fnDirection').value = f.inputs.direction;
  $('fnIntersectShow').checked = f.intersections.show;
  $('fnIntersectFrom').value = f.intersections.from;
  $('fnIntersectTo').value = f.intersections.to;
  renderCurves();
  updateOperationFields();
}

export function relabel() {
  if (app.state) renderCurves();
}

export function wire() {
  $('fnAddCurve').addEventListener('click', () => {
    if (ws().curves.length >= MAX_CURVES) return;
    update((w) => ({...w, curves: [...w.curves, {expression: '', min: '', max: ''}], active: w.curves.length}));
    renderCurves();
    $(`fnCurve${ws().active}`)?.focus();
  });
  $('fnAngle').addEventListener('change', (e) => { update((w) => ({...w, angle: e.target.value})); draw(); checkSoon(); });
  $('fnOperation').addEventListener('change', (e) => { update((w) => ({...w, operation: e.target.value})); updateOperationFields(); });
  for (const [id, key] of [['fnX', 'x'], ['fnA', 'a'], ['fnB', 'b'], ['fnPoint', 'point']]) {
    $(id).addEventListener('input', (e) => update((w) => ({...w, inputs: {...w.inputs, [key]: e.target.value}})));
  }
  $('fnDirection').addEventListener('change', (e) => update((w) => ({...w, inputs: {...w.inputs, direction: e.target.value}})));
  $('fnCalculate').addEventListener('click', calculate);
  $('fnIntersectShow').addEventListener('change', (e) => {
    update((w) => ({...w, intersections: {...w.intersections, show: e.target.checked}}));
    updateOperationFields();
    calculateIntersections();
  });
  for (const [id, key] of [['fnIntersectFrom', 'from'], ['fnIntersectTo', 'to']]) {
    $(id).addEventListener('input', (e) => update((w) => ({...w, intersections: {...w.intersections, [key]: e.target.value}})));
  }
  // Graph: buttons, drag to pan, wheel to zoom.
  $('zoomIn').addEventListener('click', () => changeView((v) => ({...v, span: Math.max(1e-6, v.span / 1.5)})));
  $('zoomOut').addEventListener('click', () => changeView((v) => ({...v, span: Math.min(1e6, v.span * 1.5)})));
  $('resetView').addEventListener('click', () => changeView(() => ({cx: 0, cy: 0, span: 10})));
  let drag = null;
  $('graph').addEventListener('pointerdown', (e) => { drag = {x: e.clientX, y: e.clientY, view: ws().view}; e.target.setPointerCapture(e.pointerId); });
  $('graph').addEventListener('pointermove', (e) => {
    if (!drag) return;
    const perPixel = drag.view.span / $('graph').clientWidth;
    changeView(() => ({...drag.view, cx: drag.view.cx - (e.clientX - drag.x) * perPixel, cy: drag.view.cy + (e.clientY - drag.y) * perPixel}));
  });
  $('graph').addEventListener('pointerup', () => (drag = null));
  $('graph').addEventListener('wheel', (e) => { e.preventDefault(); changeView((v) => ({...v, span: Math.min(1e6, Math.max(1e-6, v.span * (e.deltaY > 0 ? 1.15 : 1 / 1.15)))})); }, {passive: false});
  new ResizeObserver(() => draw()).observe($('graph'));
}

/** Called when the tab becomes visible. */
export const show = draw;
