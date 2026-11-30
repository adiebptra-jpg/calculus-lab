// Temporary UI for Tahap 1. Its only jobs: read inputs into the project
// state, ask src/app for results, and draw them. All maths lives in
// src/core; all file access lives in electron/; all texts live in
// src/app/i18n. This file will be replaced by the Figma design.
//
// Safety rule (SAFE-03): never use innerHTML. Text goes in with textContent.
import {createState} from '../app/state.js';
import {runFunctions, plotCurves, validateCurve, runIntersections, MAX_CURVES} from '../app/workspaces/functions.js';
import {runAlgebra, validateAlgebra} from '../app/workspaces/algebra.js';
import {runMatrix, resizeMatrix, MATRIX_OPERATIONS, NEEDS_B} from '../app/workspaces/matrix.js';
import {runTrig, TRIANGLE_CASES} from '../app/workspaces/trig.js';
import {samplePolylines, viewBounds, toScreen, gridTicks} from '../app/graph.js';
import {triangleDiagram, sliderRange} from '../app/triangle-diagram.js';
import {createTranslator, msg, LANGUAGES, DEFAULT_LANGUAGE} from '../app/i18n/index.js';
import {isFromOtherEngine} from '../storage/schema.js';
import {createFileMenu} from './file-menu.js';

const api = window.calculusLab;
const $ = (id) => document.getElementById(id);
const present = (nodes) => nodes.filter((n) => n !== null && n !== undefined && n !== false);
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...present(children));
  return node;
}
/** replaceChildren that skips empty slots (fixes the "null" text bug). */
const fill = (box, ...nodes) => box.replaceChildren(...present(nodes));
const SVG = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== undefined) node.textContent = text;
  return node;
}

// ---------------------------------------------------------------- preferences & language
// The language, theme and menu position are viewer preferences, not project data.
const prefs = {
  get(key, fallback) { try { return localStorage.getItem('calculus-lab.' + key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem('calculus-lab.' + key, value); } catch { /* storage unavailable */ } },
};
let translator = createTranslator(prefs.get('language', DEFAULT_LANGUAGE));
const t = (message, params) => translator.t(message, params);
// Errors from the main process arrive as "Error invoking remote method 'x': Error: …".
const apiError = (e) => ({core: String(e?.message ?? e).replace(/^Error invoking remote method '[^']+': (?:\w*Error: )?/, '')});

let info;
let state;
let fileMenu;
let saveTimer = null;
let saving = Promise.resolve();
let lastStatus = null; // {message, isError} — kept so it can be re-translated
let projectItems = [];
let trigSolution = 0; // which SSA solution is drawn (view-only)
const results = {functions: null, intersections: null, algebra: null, matrix: null, trig: null};

// Curve styles: dash pattern + colour so curves differ without relying on colour alone.
const DASHES = [[], [10, 6], [2, 5], [12, 4, 2, 4], [16, 5, 4, 5], [5, 3]];

// ---------------------------------------------------------------- status
function status(message, isError = false) {
  lastStatus = {message, isError};
  $('saveStatus').textContent = t(message);
  $('saveStatus').style.color = isError ? 'var(--error)' : '';
}

// ---------------------------------------------------------------- projects
async function refreshProjectList() {
  projectItems = await api.projects.list();
  updateProjectLabels();
  return projectItems;
}
function updateProjectLabels() {
  if (!state) return;
  $('projectName').textContent = state.project.name;
  document.title = `${state.project.name} — Calculus Lab`;
  fileMenu?.update({items: projectItems, id: state.project.id, name: state.project.name});
}

async function openProject(id) {
  await flushSave();
  try {
    const {project, recovered} = await api.projects.load(id);
    state.load(project);
    trigSolution = 0;
    fillInputs();
    updateProjectLabels();
    status(recovered ? msg('status.recovered') : msg('status.saved'), recovered);
  } catch (e) {
    status(msg('status.openFailed', {error: apiError(e)}), true);
  }
}

function scheduleSave() {
  status(msg('status.unsaved'));
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 1000);
}

function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  // Saves run one after another; each takes the latest state when it starts,
  // so it always carries the revision returned by the previous save.
  saving = saving.then(async () => {
    if (!state.dirty) return;
    const snapshot = state.project;
    try {
      const saved = await api.projects.save(snapshot);
      // Keep edits typed while saving: only take the new revision and stamps.
      state.load({...state.project, revision: saved.revision, savedAt: saved.savedAt, engineVersion: saved.engineVersion}, {clean: state.project === snapshot});
      showEngineNotice();
      status(msg(state.dirty ? 'status.unsaved' : 'status.saved'));
    } catch (e) {
      status(msg('status.notSaved', {error: apiError(e)}), true);
    }
  });
  return saving;
}
const flushSave = () => (saveTimer ? saveNow() : saving);

function showEngineNotice() {
  const p = state.project;
  const notice = $('engineNotice');
  notice.hidden = !isFromOtherEngine(p, info.engineVersion);
  notice.textContent = t('engine.notice', {saved: p.engineVersion, current: info.engineVersion});
}

// Menu actions ----------------------------------------------------------
const menuActions = {
  async onOpen(id) { await openProject(id); },
  async onRename(name) {
    state.set('name', name.slice(0, 120));
    updateProjectLabels();
    await saveNow();
    await refreshProjectList();
  },
  onSave: () => saveNow(),
  async onExport() {
    await flushSave();
    const r = await api.projects.exportFile(state.project.id).catch((e) => ({error: apiError(e)}));
    if (r.error) status(msg('status.exportFailed', {error: r.error}), true);
    else status(msg(r.cancelled ? 'status.exportCancelled' : 'status.exported'));
  },
  async onDelete() {
    await flushSave();
    const r = await api.projects.remove(state.project.id).catch((e) => ({error: apiError(e)}));
    if (r.cancelled) return;
    if (r.error) return status(r.error, true);
    const items = await refreshProjectList();
    const next = items.find((p) => !p.error);
    if (next) await openProject(next.id);
    else { const p = await api.projects.create(t('project.first')); await refreshProjectList(); await openProject(p.id); }
    status(msg('status.trashed'));
  },
  async onNew() {
    await flushSave();
    const p = await api.projects.create(t('project.new', {date: new Date().toLocaleDateString(translator.language)}));
    await refreshProjectList();
    await openProject(p.id);
  },
  async onImport() {
    const r = await api.projects.importFile().catch((e) => ({error: apiError(e)}));
    if (r.error) return status(msg('status.importRefused', {error: r.error}), true);
    if (r.cancelled) return;
    await refreshProjectList();
    await openProject(r.project.id);
    status(msg('status.imported'));
  },
};

// ---------------------------------------------------------------- workspaces
function showWorkspace(name) {
  for (const tab of document.querySelectorAll('[data-workspace]')) tab.setAttribute('aria-selected', String(tab.dataset.workspace === name));
  for (const ws of ['functions', 'algebra', 'matrix', 'trig']) $('ws-' + ws).hidden = ws !== name;
  if (name === 'functions') drawGraph();
  if (name === 'trig') drawTriangle();
}

/** Put the project's inputs into the form, then calculate everything. */
function fillInputs() {
  const {workspaces: w, notes, activeWorkspace} = state.project;
  const f = w.functions;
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
  $('algExpression').value = w.algebra.expression;
  $('mxOperation').value = w.matrix.operation;
  $('trCase').value = w.trig.caseId;
  $('trUnit').value = w.trig.angleUnit;
  $('notes').value = notes;
  renderCurves();
  updateOperationFields();
  renderMatrixInputs();
  renderTrigFields();
  showEngineNotice();
  calculateAll(); // an opened project shows its results right away
  checkInputs();
  showWorkspace(activeWorkspace);
}

const calculators = {
  functions: () => runFunctions(state.project.workspaces.functions),
  intersections: () => (state.project.workspaces.functions.intersections.show ? runIntersections(state.project.workspaces.functions) : null),
  algebra: () => runAlgebra(state.project.workspaces.algebra),
  matrix: () => runMatrix(state.project.workspaces.matrix),
  trig: () => runTrig(state.project.workspaces.trig),
};
const renderers = {
  functions: renderFunctions,
  intersections: renderIntersections,
  algebra: renderAlgebra,
  matrix: renderMatrixResult,
  trig: (r) => { renderTrigResult(r); drawTriangle(); },
};

function calculate(workspace) {
  results[workspace] = calculators[workspace]();
  renderers[workspace](results[workspace]);
  if (workspace === 'intersections') drawGraph();
}
function calculateAll() {
  for (const ws of Object.keys(calculators)) calculate(ws);
}
function rerenderResults() {
  for (const [ws, r] of Object.entries(results)) if (r || ws === 'intersections') renderers[ws](r);
}
const errorBox = (box, error) => fill(box, el('p', {class: 'error', textContent: t(error)}));

// Show input problems while typing (after a short pause).
let checkTimer = null;
function scheduleCheck() {
  clearTimeout(checkTimer);
  checkTimer = setTimeout(checkInputs, 500);
}
function checkInputs() {
  const f = state.project.workspaces.functions;
  f.curves.forEach((_, i) => {
    const problem = validateCurve(f, i);
    const box = $(`fnCurveError${i}`);
    const input = $(`fnCurve${i}`);
    if (box) box.textContent = problem ? t(problem) : '';
    input?.setAttribute('aria-invalid', String(!!problem));
  });
  const algProblem = validateAlgebra(state.project.workspaces.algebra);
  $('algInputError').textContent = algProblem ? t(algProblem) : '';
  $('algExpression').setAttribute('aria-invalid', String(!!algProblem));
}

// Functions: curve list ---------------------------------------------------
function renderCurves() {
  const f = state.project.workspaces.functions;
  const focusedId = document.activeElement?.id;
  fill($('fnCurves'), ...f.curves.map((curve, i) => {
    const name = `f${i + 1}`;
    const select = el('button', {type: 'button', class: 'curve-name', textContent: `${name}(x)`, 'aria-pressed': String(i === f.active), title: t('fn.curves.select', {name}), 'aria-label': t('fn.curves.select', {name})});
    select.addEventListener('click', () => {
      state.update('functions', (w) => ({...w, active: i}));
      scheduleSave();
      renderCurves();
      calculate('functions');
      drawGraph();
    });
    const input = el('input', {id: `fnCurve${i}`, class: 'expr', value: curve.expression, maxLength: 400, autocomplete: 'off', spellcheck: false, 'aria-label': `${name}(x)`, 'aria-describedby': `fnCurveError${i}`});
    input.addEventListener('input', (e) => {
      state.update('functions', (w) => { w.curves[i].expression = e.target.value; return w; });
      scheduleSave();
      drawGraph();
      scheduleCheck();
    });
    input.addEventListener('focus', () => {
      if (state.project.workspaces.functions.active !== i) select.click();
    });
    input.addEventListener('keydown', (e) => e.key === 'Enter' && calculateFunctions());
    const remove = f.curves.length > 1
      ? el('button', {type: 'button', textContent: '×', title: t('fn.curves.remove', {name}), 'aria-label': t('fn.curves.remove', {name})})
      : null;
    remove?.addEventListener('click', () => {
      state.update('functions', (w) => {
        w.curves.splice(i, 1);
        w.active = Math.min(w.active > i ? w.active - 1 : w.active, w.curves.length - 1);
        return w;
      });
      scheduleSave();
      renderCurves();
      calculateFunctions();
    });
    const bound = (key) => {
      const field = el('input', {id: `fnCurve${i}${key}`, value: curve[key], maxLength: 40, inputmode: 'decimal', 'aria-label': `${name} ${t(key === 'min' ? 'fn.curves.min' : 'fn.curves.max')}`, placeholder: key === 'min' ? '−∞' : '∞'});
      field.addEventListener('input', (e) => {
        state.update('functions', (w) => { w.curves[i][key] = e.target.value; return w; });
        scheduleSave();
        drawGraph();
        scheduleCheck();
      });
      return field;
    };
    const swatch = el('span', {class: 'swatch', 'aria-hidden': 'true'});
    swatch.style.borderTopStyle = i === 0 ? 'solid' : i === 2 ? 'dotted' : 'dashed';
    return el('div', {class: `curve${i === f.active ? ' active' : ''}`},
      el('div', {class: 'curve-head'}, select, input, remove),
      el('div', {class: 'curve-domain'}, swatch, el('span', {textContent: t('fn.curves.domain')}), bound('min'), el('span', {textContent: '≤ x ≤'}), bound('max')),
      el('p', {id: `fnCurveError${i}`, class: 'input-error', 'aria-live': 'polite'}),
    );
  }));
  $('fnAddCurve').disabled = f.curves.length >= MAX_CURVES;
  $('fnOperationFor').textContent = t('fn.operationFor', {name: `f${f.active + 1}`});
  if (focusedId) $(focusedId)?.focus();
  checkInputs();
}

function calculateFunctions() {
  calculate('functions');
  calculate('intersections');
}

function updateOperationFields() {
  const op = $('fnOperation').value;
  for (const row of document.querySelectorAll('#ws-functions [data-for]')) row.hidden = !row.dataset.for.split(' ').includes(op);
  $('fnIntersectRange').hidden = !state?.project.workspaces.functions.intersections.show;
}

function renderFunctions(result) {
  const box = $('fnResult');
  if (!result.ok) return errorBox(box, result.error);
  fill(box, ...result.lines.flatMap((l) => [
    el('div', {class: 'line'}, el('b', {textContent: t(l.label)}), el('span', {class: 'formula', textContent: `${l.approximate ? '≈' : '='} ${t(l.value)}`})),
    ...l.details.map((d) => el('p', {class: 'detail', textContent: t(d)})),
  ]));
}

function renderIntersections(r) {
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

function drawGraph() {
  const canvas = $('graph');
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height || !state) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();
  const fnState = state.project.workspaces.functions;
  const view = fnState.view;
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
  const {curves, reason} = plotCurves(fnState);
  const message = $('graphMessage');
  message.hidden = !reason;
  message.textContent = reason ? t(reason) : '';
  message.classList.toggle('problem', !!reason && reason.key !== 'graph.empty');
  const order = curves.filter((c) => c.f).sort((p, q) => (p.index === fnState.active) - (q.index === fnState.active));
  const palette = [color('--curve'), color('--accent')];
  for (const c of order) {
    ctx.strokeStyle = palette[c.index % 2];
    ctx.lineWidth = c.index === fnState.active ? 2.8 : 1.8;
    ctx.setLineDash(DASHES[c.index]);
    for (const line of samplePolylines(c.f, view, width, height)) {
      ctx.beginPath();
      line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  // Intersection markers P1, P2…
  const inter = results.intersections;
  if (fnState.intersections.show && inter?.ok) {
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
  fill($('graphLegend'), ...curves.filter((c) => state.project.workspaces.functions.curves[c.index].expression.trim()).map((c) => {
    const sample = el('span', {class: 'swatch', 'aria-hidden': 'true'});
    sample.style.borderTopColor = palette[c.index % 2];
    sample.style.borderTopStyle = c.index === 0 ? 'solid' : c.index === 2 ? 'dotted' : 'dashed';
    return el('li', {}, sample, el('span', {class: 'formula', textContent: `f${c.index + 1}(x) = ${fnState.curves[c.index].expression}`}));
  }));
}

function changeView(change) {
  state.update('functions', (f) => ({...f, view: change(f.view)}));
  scheduleSave();
  drawGraph();
}

// Algebra ---------------------------------------------------------------
function renderAlgebra(r) {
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
  // Steps live in their own panel on the right (the space beside the input).
  fill(steps, ...r.steps.map((s) => el('li', {}, el('div', {class: 'step-title', textContent: t({core: s.title})}), el('div', {class: 'formula step-math', textContent: s.source}))));
}

// Matrix ----------------------------------------------------------------
function renderMatrixInputs() {
  const m = state.project.workspaces.matrix;
  for (const name of ['a', 'b']) {
    const upper = name.toUpperCase();
    const matrix = m[name];
    $(`mx${upper}Rows`).value = matrix.length;
    $(`mx${upper}Cols`).value = matrix[0].length;
    const grid = $(`mx${upper}`);
    grid.style.gridTemplateColumns = `repeat(${matrix[0].length}, auto)`;
    fill(grid, ...matrix.flatMap((row, i) =>
      row.map((cell, j) =>
        el('input', {
          value: cell,
          'aria-label': t('mx.cellAria', {name: upper, row: i + 1, col: j + 1}),
          maxLength: 60,
          oninput: (e) => {
            state.update('matrix', (mx) => { mx[name][i][j] = e.target.value; return mx; });
            scheduleSave();
          },
        }),
      ),
    ));
  }
  $('mxBField').hidden = !NEEDS_B.includes(m.operation);
}

function matrixTable(rows) {
  return el('table', {class: 'matrix'}, ...rows.map((r) => el('tr', {}, ...r.map((v) => el('td', {textContent: v})))));
}
function renderMatrixResult(r) {
  const box = $('mxResult');
  if (!r.ok) return errorBox(box, r.error);
  const note = t('mx.stepsNote');
  fill(box,
    el('div', {class: 'line'}, el('b', {textContent: t(r.title)}), r.scalar !== undefined ? el('span', {class: 'formula', textContent: '= ' + r.scalar}) : null),
    r.matrix ? matrixTable(r.matrix) : null,
    el('p', {class: 'detail', textContent: t(r.note)}),
    el('details', {}, el('summary', {textContent: t('mx.steps', {count: r.steps.length})}),
      note ? el('p', {class: 'detail', textContent: note}) : null,
      el('ol', {}, ...r.steps.map((s) => el('li', {}, el('div', {textContent: s.title}), s.detail ? el('p', {class: 'detail', textContent: s.detail}) : null, s.matrix ? matrixTable(s.matrix) : null)))),
  );
}

// Trigonometry ------------------------------------------------------------
let trigTimer = null;
function scheduleTrig() {
  clearTimeout(trigTimer);
  trigTimer = setTimeout(() => calculate('trig'), 150);
}

function renderTrigFields() {
  const tr = state.project.workspaces.trig;
  const config = TRIANGLE_CASES[tr.caseId];
  const unit = tr.angleUnit === 'rad' ? 'rad' : '°';
  fill($('trFields'), ...(config?.fields ?? []).map((k) => {
    const isAngle = k === k.toUpperCase();
    const label = isAngle ? t('tr.angleField', {name: k, unit}) : t('tr.sideField', {name: k});
    const input = el('input', {
      id: `trField${k}`,
      value: tr.raw[k] ?? '',
      maxLength: 120,
      placeholder: isAngle && unit === 'rad' ? t('tr.radPlaceholder') : '',
    });
    const numeric = Number(String(tr.raw[k] ?? '').replace(',', '.'));
    const range = sliderRange(k, numeric, {angleUnit: tr.angleUnit, rightTriangle: config.type === 'right'});
    const slider = el('input', {type: 'range', min: range.min, max: range.max, step: range.step, 'aria-label': t('tr.adjust', {name: label})});
    slider.value = Number.isFinite(numeric) ? String(numeric) : String(range.min);
    const set = (value) => {
      state.update('trig', (s) => ({...s, raw: {...s.raw, [k]: value}}));
      trigSolution = 0;
      scheduleSave();
      scheduleTrig();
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

function renderTrigResult(r) {
  const box = $('trResult');
  if (!r.ok) return errorBox(box, r.error);
  const unit = r.angleUnit === 'rad' ? ' rad' : '°';
  trigSolution = Math.min(trigSolution, r.solutions.length - 1);
  fill(box,
    r.solutions.length > 1 ? el('p', {class: 'detail', textContent: t('tr.ambiguous', {count: r.solutions.length})}) : null,
    ...r.solutions.map((s, i) =>
      el('div', {},
        r.solutions.length > 1 ? el('b', {textContent: t('tr.solution', {n: i + 1})}) : null,
        el('div', {class: 'line formula', textContent: `a ≈ ${s.sides.a}   b ≈ ${s.sides.b}   c ≈ ${s.sides.c}`}),
        el('div', {class: 'line formula', textContent: `A ≈ ${s.angles.A}${unit}   B ≈ ${s.angles.B}${unit}   C ≈ ${s.angles.C}${unit}`}),
        el('details', {}, el('summary', {textContent: t('tr.steps')}),
          t('mx.stepsNote') ? el('p', {class: 'detail', textContent: t('mx.stepsNote')}) : null,
          el('ol', {}, ...s.steps.map((st) => el('li', {}, el('div', {textContent: st.title}), el('code', {textContent: st.latex}), st.note ? el('p', {class: 'detail', textContent: st.note}) : null)))),
      ),
    ),
  );
}

/** Live triangle drawn to scale (the trigonometry display). */
function drawTriangle() {
  const svg = $('trDiagram');
  const message = $('trDiagramMessage');
  const r = results.trig;
  if (!r?.ok) {
    fill(svg);
    fill($('trSolutions'));
    message.hidden = false;
    message.textContent = t('tr.invalid');
    return;
  }
  message.hidden = true;
  const unit = r.angleUnit;
  const chosen = r.solutions[trigSolution] ?? r.solutions[0];
  // Solution switch for the ambiguous SSA case.
  fill($('trSolutions'), ...(r.solutions.length > 1 ? r.solutions.map((_, i) => {
    const b = el('button', {type: 'button', class: 'solution', textContent: t('tr.solution', {n: i + 1}), 'aria-pressed': String(i === trigSolution)});
    b.addEventListener('click', () => { trigSolution = i; drawTriangle(); });
    return b;
  }) : []));
  const d = triangleDiagram(chosen.triangle, unit);
  const nodes = [
    svgEl('polygon', {class: 'tri-outline', points: d.outline.map((p) => p.join(',')).join(' ')}),
  ];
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

// ---------------------------------------------------------------- language
function fillSelect(select, entries) {
  const current = select.value;
  fill(select, ...entries.map(([value, label]) => el('option', {value, textContent: label})));
  if (current) select.value = current;
}

/** Write every visible text in the current language. */
function applyLanguage() {
  document.documentElement.lang = translator.language;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-placeholder]')) node.placeholder = t(node.dataset.i18nPlaceholder);
  for (const node of document.querySelectorAll('[data-i18n-aria]')) node.setAttribute('aria-label', t(node.dataset.i18nAria));
  fillSelect($('mxOperation'), MATRIX_OPERATIONS.map((op) => [op, t('mx.op.' + op)]));
  fillSelect($('trCase'), Object.keys(TRIANGLE_CASES).map((id) => [id, t('tr.case.' + id)]));
  $('themeToggle').textContent = t(document.documentElement.dataset.theme === 'night' ? 'bar.theme.night' : 'bar.theme.day');
  if (info) $('footer').textContent = t('footer', {app: info.appVersion, engine: info.engineVersion, dir: info.projectsDir});
  if (lastStatus) status(lastStatus.message, lastStatus.isError);
  if (!state) return;
  updateProjectLabels();
  renderCurves();
  renderMatrixInputs();
  renderTrigFields();
  showEngineNotice();
  rerenderResults();
  drawGraph();
  drawTriangle();
}

// ---------------------------------------------------------------- wiring
function bindInput(id, workspace, apply, after) {
  $(id).addEventListener('input', (e) => {
    state.update(workspace, (w) => apply(w, e.target.value));
    scheduleSave();
    after?.();
  });
}

function wire() {
  // Tabs
  for (const tab of document.querySelectorAll('[data-workspace]')) {
    tab.addEventListener('click', () => {
      state.set('activeWorkspace', tab.dataset.workspace);
      scheduleSave();
      showWorkspace(tab.dataset.workspace);
    });
  }
  // Functions
  $('fnAddCurve').addEventListener('click', () => {
    const f = state.project.workspaces.functions;
    if (f.curves.length >= MAX_CURVES) return;
    state.update('functions', (w) => ({...w, curves: [...w.curves, {expression: '', min: '', max: ''}], active: w.curves.length}));
    scheduleSave();
    renderCurves();
    $(`fnCurve${state.project.workspaces.functions.active}`)?.focus();
  });
  $('fnAngle').addEventListener('change', (e) => { state.update('functions', (w) => ({...w, angle: e.target.value})); scheduleSave(); drawGraph(); scheduleCheck(); });
  $('fnOperation').addEventListener('change', (e) => { state.update('functions', (w) => ({...w, operation: e.target.value})); scheduleSave(); updateOperationFields(); });
  for (const [id, key] of [['fnX', 'x'], ['fnA', 'a'], ['fnB', 'b'], ['fnPoint', 'point']]) bindInput(id, 'functions', (w, v) => ({...w, inputs: {...w.inputs, [key]: v}}));
  $('fnDirection').addEventListener('change', (e) => { state.update('functions', (w) => ({...w, inputs: {...w.inputs, direction: e.target.value}})); scheduleSave(); });
  $('fnCalculate').addEventListener('click', calculateFunctions);
  $('fnIntersectShow').addEventListener('change', (e) => {
    state.update('functions', (w) => ({...w, intersections: {...w.intersections, show: e.target.checked}}));
    scheduleSave();
    updateOperationFields();
    calculate('intersections');
  });
  for (const [id, key] of [['fnIntersectFrom', 'from'], ['fnIntersectTo', 'to']]) bindInput(id, 'functions', (w, v) => ({...w, intersections: {...w.intersections, [key]: v}}));
  $('zoomIn').addEventListener('click', () => changeView((v) => ({...v, span: Math.max(1e-6, v.span / 1.5)})));
  $('zoomOut').addEventListener('click', () => changeView((v) => ({...v, span: Math.min(1e6, v.span * 1.5)})));
  $('resetView').addEventListener('click', () => changeView(() => ({cx: 0, cy: 0, span: 10})));
  let drag = null;
  $('graph').addEventListener('pointerdown', (e) => { drag = {x: e.clientX, y: e.clientY, view: state.project.workspaces.functions.view}; e.target.setPointerCapture(e.pointerId); });
  $('graph').addEventListener('pointermove', (e) => {
    if (!drag) return;
    const perPixel = drag.view.span / $('graph').clientWidth;
    changeView(() => ({...drag.view, cx: drag.view.cx - (e.clientX - drag.x) * perPixel, cy: drag.view.cy + (e.clientY - drag.y) * perPixel}));
  });
  $('graph').addEventListener('pointerup', () => (drag = null));
  $('graph').addEventListener('wheel', (e) => { e.preventDefault(); changeView((v) => ({...v, span: Math.min(1e6, Math.max(1e-6, v.span * (e.deltaY > 0 ? 1.15 : 1 / 1.15)))})); }, {passive: false});
  new ResizeObserver(() => drawGraph()).observe($('graph'));
  // Algebra
  bindInput('algExpression', 'algebra', (w, v) => ({...w, expression: v}), scheduleCheck);
  $('algSimplify').addEventListener('click', () => calculate('algebra'));
  $('algExpression').addEventListener('keydown', (e) => e.key === 'Enter' && calculate('algebra'));
  // Matrix
  $('mxOperation').addEventListener('change', (e) => { state.update('matrix', (m) => ({...m, operation: e.target.value})); scheduleSave(); renderMatrixInputs(); });
  for (const name of ['a', 'b']) {
    const upper = name.toUpperCase();
    for (const dim of ['Rows', 'Cols']) {
      $(`mx${upper}${dim}`).addEventListener('change', () => {
        state.update('matrix', (m) => ({...m, [name]: resizeMatrix(m[name], Number($(`mx${upper}Rows`).value), Number($(`mx${upper}Cols`).value))}));
        scheduleSave();
        renderMatrixInputs();
      });
    }
  }
  $('mxCalculate').addEventListener('click', () => calculate('matrix'));
  // Trigonometry: everything updates live
  $('trCase').addEventListener('change', (e) => {
    const config = TRIANGLE_CASES[e.target.value];
    state.update('trig', (s) => ({...s, caseId: e.target.value, raw: Object.fromEntries(config.fields.map((k) => [k, String(config.defaults[k])]))}));
    trigSolution = 0;
    scheduleSave();
    renderTrigFields();
    calculate('trig');
  });
  $('trUnit').addEventListener('change', (e) => {
    const unit = e.target.value;
    // Convert the known angles so the triangle stays the same.
    state.update('trig', (s) => {
      const raw = {...s.raw};
      for (const k of TRIANGLE_CASES[s.caseId].fields) {
        if (k !== k.toUpperCase()) continue;
        const r = results.trig?.ok ? results.trig.solutions[0].triangle[k] : NaN;
        if (Number.isFinite(r)) raw[k] = String(Number((unit === 'rad' ? (r * Math.PI) / 180 : (r * 180) / Math.PI).toPrecision(6)));
      }
      return {...s, angleUnit: unit, raw};
    });
    scheduleSave();
    renderTrigFields();
    calculate('trig');
  });
  $('trSolve').addEventListener('click', () => calculate('trig'));
  new ResizeObserver(() => drawTriangle()).observe($('trDiagram'));
  // Notes
  $('notes').addEventListener('input', (e) => { state.set('notes', e.target.value); scheduleSave(); });
  // Keyboard and closing
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); }
  });
  window.addEventListener('beforeunload', () => saveNow());
  // Language and theme
  $('languageToggle').addEventListener('click', () => {
    const next = LANGUAGES.find((l) => l !== translator.language);
    translator = createTranslator(next);
    prefs.set('language', next);
    applyLanguage();
  });
  $('themeToggle').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'night' ? 'day' : 'night';
    prefs.set('theme', next);
    applyTheme(next);
  });
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $('themeToggle').textContent = t(theme === 'night' ? 'bar.theme.night' : 'bar.theme.day');
  $('themeToggle').setAttribute('aria-pressed', String(theme === 'night'));
  drawGraph();
}

// ---------------------------------------------------------------- start
/**
 * Open the newest readable project. If none can be opened (all files damaged
 * and without a usable .bak), start a new project instead of stopping.
 * Damaged files are left untouched in the projects folder.
 */
async function openFirstProject() {
  let items = await api.projects.list();
  if (!items.length) {
    await api.projects.create(t('project.first'));
    items = await api.projects.list();
  }
  for (const item of items) {
    try {
      return {...(await api.projects.load(item.id)), fresh: false};
    } catch {
      /* try the next one */
    }
  }
  const created = await api.projects.create(t('project.first'));
  return {project: created, recovered: false, fresh: true};
}

async function start() {
  applyTheme(prefs.get('theme', 'night') === 'day' ? 'day' : 'night');
  applyLanguage();
  if (!api) {
    document.body.textContent = t('start.needElectron');
    return;
  }
  info = await api.info();
  const {project, recovered, fresh} = await openFirstProject();
  state = createState(project);
  fileMenu = createFileMenu($('fileMenu'), {t, prefs, ...menuActions});
  wire();
  await refreshProjectList();
  applyLanguage();
  fillInputs();
  if (fresh) status(msg('status.freshStart'), true);
  else status(recovered ? msg('status.recovered') : msg('status.saved'), recovered);
}

start().catch((e) => {
  document.body.prepend(el('p', {class: 'notice', textContent: t('start.failed', {error: apiError(e)})}));
});
