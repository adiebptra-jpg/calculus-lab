// Temporary UI for Tahap 1. Its only jobs: read inputs into the project
// state, ask src/app for results, and draw them. All maths lives in
// src/core; all file access lives in electron/. This file will be replaced
// by the Figma design, so it stays deliberately plain.
//
// Safety rule (SAFE-03): never use innerHTML. Text goes in with textContent.
import {createState} from '../app/state.js';
import {runFunctions, plotFunction} from '../app/workspaces/functions.js';
import {runAlgebra} from '../app/workspaces/algebra.js';
import {runMatrix, resizeMatrix, MATRIX_OPERATIONS, NEEDS_B} from '../app/workspaces/matrix.js';
import {runTrig, TRIANGLE_CASES} from '../app/workspaces/trig.js';
import {samplePolylines, viewBounds, toScreen, gridTicks} from '../app/graph.js';
import {isFromOtherEngine} from '../storage/schema.js';

const api = window.calculusLab;
const $ = (id) => document.getElementById(id);
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}

let info;
let state;
let saveTimer = null;
let saving = Promise.resolve();

// ---------------------------------------------------------------- status
function status(text, isError = false) {
  $('saveStatus').textContent = text;
  $('saveStatus').style.color = isError ? 'var(--error)' : '';
}

// ---------------------------------------------------------------- projects
async function refreshProjectList(selectedId) {
  const items = await api.projects.list();
  const select = $('projectSelect');
  select.replaceChildren(
    ...items.map((p) => el('option', {value: p.id, textContent: p.error ? `${p.name} (damaged)` : p.name})),
  );
  if (selectedId) select.value = selectedId;
  return items;
}

async function openProject(id) {
  await flushSave();
  const {project, recovered, error} = await api.projects.load(id);
  state.load(project);
  fillInputs();
  if (recovered) status(`Recovered the previous save (${error}).`, true);
  else status('Saved on this computer');
}

function scheduleSave() {
  status('Unsaved changes…');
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
      status(state.dirty ? 'Unsaved changes…' : 'Saved on this computer');
    } catch (e) {
      status('Not saved: ' + e.message, true);
    }
  });
  return saving;
}
const flushSave = () => (saveTimer ? saveNow() : saving);

function showEngineNotice() {
  const p = state.project;
  const notice = $('engineNotice');
  notice.hidden = !isFromOtherEngine(p, info.engineVersion);
  notice.textContent = `This project was last saved with engine ${p.engineVersion}. Results are recalculated with engine ${info.engineVersion}; check them before relying on old notes.`;
}

// ---------------------------------------------------------------- workspaces
function showWorkspace(name) {
  for (const tab of document.querySelectorAll('[data-workspace]')) tab.setAttribute('aria-selected', String(tab.dataset.workspace === name));
  for (const ws of ['functions', 'algebra', 'matrix', 'trig']) $('ws-' + ws).hidden = ws !== name;
  if (name === 'functions') drawGraph();
}

function fillInputs() {
  const {workspaces: w, notes, activeWorkspace} = state.project;
  $('fnExpression').value = w.functions.expression;
  $('fnAngle').value = w.functions.angle;
  $('fnOperation').value = w.functions.operation;
  $('fnX').value = w.functions.inputs.x;
  $('fnA').value = w.functions.inputs.a;
  $('fnB').value = w.functions.inputs.b;
  $('fnPoint').value = w.functions.inputs.point;
  $('fnDirection').value = w.functions.inputs.direction;
  $('algExpression').value = w.algebra.expression;
  $('mxOperation').value = w.matrix.operation;
  $('trCase').value = w.trig.caseId;
  $('trUnit').value = w.trig.angleUnit;
  $('notes').value = notes;
  for (const id of ['fnResult', 'algResult', 'mxResult', 'trResult']) $(id).replaceChildren();
  updateOperationFields();
  renderMatrixInputs();
  renderTrigFields();
  showEngineNotice();
  showWorkspace(activeWorkspace);
}

// Functions -------------------------------------------------------------
function updateOperationFields() {
  const op = $('fnOperation').value;
  for (const row of document.querySelectorAll('#ws-functions [data-for]')) row.hidden = !row.dataset.for.split(' ').includes(op);
}

function renderLines(box, result) {
  if (!result.ok) return box.replaceChildren(el('p', {class: 'error', textContent: result.error}));
  box.replaceChildren(
    ...result.lines.flatMap((l) => [
      el('div', {class: 'line'}, el('b', {textContent: l.label}), el('span', {class: 'formula', textContent: `${l.approximate ? '≈' : '='} ${l.value}`})),
      l.detail ? el('p', {class: 'detail', textContent: l.detail}) : null,
    ]),
  );
}

function drawGraph() {
  const canvas = $('graph');
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();
  const view = state.project.workspaces.functions.view;
  const b = viewBounds(view, width, height);
  const s = toScreen(b, width, height);
  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = 1;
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
  const f = plotFunction(state.project.workspaces.functions);
  if (!f) return;
  ctx.strokeStyle = color('--curve');
  ctx.lineWidth = 2.5;
  for (const line of samplePolylines(f, view, width, height)) {
    ctx.beginPath();
    line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
}

function changeView(change) {
  state.update('functions', (f) => ({...f, view: change(f.view)}));
  scheduleSave();
  drawGraph();
}

// Algebra ---------------------------------------------------------------
function renderAlgebra(r) {
  const box = $('algResult');
  if (!r.ok) return box.replaceChildren(el('p', {class: 'error', textContent: r.error}));
  box.replaceChildren(
    el('div', {class: 'line'}, el('b', {textContent: 'Result'}), el('span', {class: 'formula', textContent: '= ' + r.result})),
    r.conditions.length ? el('p', {class: 'detail', textContent: 'Valid where ' + r.conditions.map((c) => `${c} ≠ 0`).join(', ') + '.'}) : null,
    r.hasFunctions ? el('p', {class: 'detail', textContent: 'Function terms (roots, logs, trig) are kept as they are.'}) : null,
    el('ol', {}, ...r.steps.map((s) => el('li', {}, el('span', {textContent: s.title + ': '}), el('code', {textContent: s.source})))),
  );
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
    grid.replaceChildren(
      ...matrix.flatMap((row, i) =>
        row.map((cell, j) =>
          el('input', {
            value: cell,
            'aria-label': `${upper} row ${i + 1} column ${j + 1}`,
            maxLength: 60,
            oninput: (e) => {
              state.update('matrix', (mx) => { mx[name][i][j] = e.target.value; return mx; });
              scheduleSave();
            },
          }),
        ),
      ),
    );
  }
  $('mxBField').hidden = !NEEDS_B.includes(m.operation);
}

function matrixTable(rows) {
  return el('table', {class: 'matrix'}, ...rows.map((r) => el('tr', {}, ...r.map((v) => el('td', {textContent: v})))));
}
function renderMatrixResult(r) {
  const box = $('mxResult');
  if (!r.ok) return box.replaceChildren(el('p', {class: 'error', textContent: r.error}));
  box.replaceChildren(
    el('div', {class: 'line'}, el('b', {textContent: r.title}), r.scalar !== undefined ? el('span', {class: 'formula', textContent: '= ' + r.scalar}) : null),
    r.matrix ? matrixTable(r.matrix) : null,
    el('p', {class: 'detail', textContent: r.note}),
    el('details', {}, el('summary', {textContent: `Steps (${r.steps.length})`}),
      el('ol', {}, ...r.steps.map((s) => el('li', {}, el('div', {textContent: s.title}), s.detail ? el('p', {class: 'detail', textContent: s.detail}) : null, s.matrix ? matrixTable(s.matrix) : null)))),
  );
}

// Trig ------------------------------------------------------------------
function renderTrigFields() {
  const t = state.project.workspaces.trig;
  const config = TRIANGLE_CASES[t.caseId];
  const unit = t.angleUnit === 'rad' ? 'rad' : '°';
  $('trFields').replaceChildren(
    ...(config?.fields ?? []).map((k) =>
      el('label', {textContent: k === k.toUpperCase() ? `Angle ${k} (${unit})` : `Side ${k}`},
        el('input', {
          value: t.raw[k] ?? '',
          maxLength: 120,
          placeholder: k === k.toUpperCase() && unit === 'rad' ? 'e.g. π/6' : '',
          oninput: (e) => { state.update('trig', (tr) => ({...tr, raw: {...tr.raw, [k]: e.target.value}})); scheduleSave(); },
        }),
      ),
    ),
  );
}
function renderTrigResult(r) {
  const box = $('trResult');
  if (!r.ok) return box.replaceChildren(el('p', {class: 'error', textContent: r.error}));
  const unit = r.angleUnit === 'rad' ? ' rad' : '°';
  box.replaceChildren(
    r.solutions.length > 1 ? el('p', {class: 'detail', textContent: `${r.solutions.length} triangles fit these values (ambiguous SSA case).`}) : null,
    ...r.solutions.map((s, i) =>
      el('div', {},
        r.solutions.length > 1 ? el('b', {textContent: `Solution ${i + 1}`}) : null,
        el('div', {class: 'line formula', textContent: `a ≈ ${s.sides.a}   b ≈ ${s.sides.b}   c ≈ ${s.sides.c}`}),
        el('div', {class: 'line formula', textContent: `A ≈ ${s.angles.A}${unit}   B ≈ ${s.angles.B}${unit}   C ≈ ${s.angles.C}${unit}`}),
        el('details', {}, el('summary', {textContent: 'Steps'}),
          el('ol', {}, ...s.steps.map((st) => el('li', {}, el('div', {textContent: st.title}), el('code', {textContent: st.latex}), st.note ? el('p', {class: 'detail', textContent: st.note}) : null)))),
      ),
    ),
  );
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
  bindInput('fnExpression', 'functions', (w, v) => ({...w, expression: v}), drawGraph);
  $('fnAngle').addEventListener('change', (e) => { state.update('functions', (w) => ({...w, angle: e.target.value})); scheduleSave(); drawGraph(); });
  $('fnOperation').addEventListener('change', (e) => { state.update('functions', (w) => ({...w, operation: e.target.value})); scheduleSave(); updateOperationFields(); });
  for (const [id, key] of [['fnX', 'x'], ['fnA', 'a'], ['fnB', 'b'], ['fnPoint', 'point']]) bindInput(id, 'functions', (w, v) => ({...w, inputs: {...w.inputs, [key]: v}}));
  $('fnDirection').addEventListener('change', (e) => { state.update('functions', (w) => ({...w, inputs: {...w.inputs, direction: e.target.value}})); scheduleSave(); });
  $('fnCalculate').addEventListener('click', () => renderLines($('fnResult'), runFunctions(state.project.workspaces.functions)));
  $('fnExpression').addEventListener('keydown', (e) => e.key === 'Enter' && $('fnCalculate').click());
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
  bindInput('algExpression', 'algebra', (w, v) => ({...w, expression: v}));
  $('algSimplify').addEventListener('click', () => renderAlgebra(runAlgebra(state.project.workspaces.algebra)));
  $('algExpression').addEventListener('keydown', (e) => e.key === 'Enter' && $('algSimplify').click());
  // Matrix
  $('mxOperation').replaceChildren(...Object.entries(MATRIX_OPERATIONS).map(([v, label]) => el('option', {value: v, textContent: label})));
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
  $('mxCalculate').addEventListener('click', () => renderMatrixResult(runMatrix(state.project.workspaces.matrix)));
  // Trig
  $('trCase').replaceChildren(...Object.entries(TRIANGLE_CASES).map(([v, c]) => el('option', {value: v, textContent: c.label})));
  $('trCase').addEventListener('change', (e) => {
    const config = TRIANGLE_CASES[e.target.value];
    state.update('trig', (t) => ({...t, caseId: e.target.value, raw: Object.fromEntries(config.fields.map((k) => [k, String(config.defaults[k])]))}));
    scheduleSave();
    renderTrigFields();
  });
  $('trUnit').addEventListener('change', (e) => { state.update('trig', (t) => ({...t, angleUnit: e.target.value})); scheduleSave(); renderTrigFields(); });
  $('trSolve').addEventListener('click', () => renderTrigResult(runTrig(state.project.workspaces.trig)));
  // Notes
  $('notes').addEventListener('input', (e) => { state.set('notes', e.target.value); scheduleSave(); });
  // Project bar
  $('projectSelect').addEventListener('change', (e) => openProject(e.target.value).catch((err) => status(err.message, true)));
  $('newProject').addEventListener('click', async () => {
    await flushSave();
    const p = await api.projects.create(`Project ${new Date().toLocaleDateString()}`);
    await refreshProjectList(p.id);
    await openProject(p.id);
  });
  $('saveProject').addEventListener('click', () => saveNow());
  $('exportProject').addEventListener('click', async () => {
    await flushSave();
    const r = await api.projects.exportFile(state.project.id).catch((e) => ({error: e.message}));
    status(r.error ? 'Export failed: ' + r.error : r.cancelled ? 'Export cancelled' : 'Exported a backup copy', !!r.error);
  });
  $('importProject').addEventListener('click', async () => {
    const r = await api.projects.importFile().catch((e) => ({error: e.message}));
    if (r.error) return status('Import refused: ' + r.error, true);
    if (r.cancelled) return;
    await refreshProjectList(r.project.id);
    await openProject(r.project.id);
    status('Imported as a new project');
  });
  $('deleteProject').addEventListener('click', async () => {
    await flushSave();
    const r = await api.projects.remove(state.project.id).catch((e) => ({error: e.message}));
    if (r.cancelled) return;
    if (r.error) return status(r.error, true);
    const items = await refreshProjectList();
    if (items.length) await openProject(items[0].id);
    else { const p = await api.projects.create('My first project'); await refreshProjectList(p.id); await openProject(p.id); }
    status('Moved to trash');
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); }
  });
  window.addEventListener('beforeunload', () => saveNow());
  // Theme (a viewer preference, not project data)
  const applyTheme = (t) => {
    document.documentElement.dataset.theme = t;
    $('themeToggle').textContent = t === 'night' ? 'Night' : 'Day';
    $('themeToggle').setAttribute('aria-pressed', String(t === 'night'));
    drawGraph();
  };
  let theme = 'night';
  try { theme = localStorage.getItem('calculus-lab.theme') === 'day' ? 'day' : 'night'; } catch { /* storage unavailable */ }
  applyTheme(theme);
  $('themeToggle').addEventListener('click', () => {
    theme = theme === 'night' ? 'day' : 'night';
    try { localStorage.setItem('calculus-lab.theme', theme); } catch { /* ignore */ }
    applyTheme(theme);
  });
}

// ---------------------------------------------------------------- start
async function start() {
  if (!api) {
    document.body.textContent = 'Calculus Lab must be started through Electron (npm start).';
    return;
  }
  info = await api.info();
  $('footer').textContent = `Calculus Lab ${info.appVersion} · engine ${info.engineVersion} · projects are stored only on this computer: ${info.projectsDir}`;
  let items = await refreshProjectList();
  if (!items.length) {
    await api.projects.create('My first project');
    items = await refreshProjectList();
  }
  const first = items.find((p) => !p.error) ?? items[0];
  const {project} = await api.projects.load(first.id);
  state = createState(project);
  wire();
  $('projectSelect').value = project.id;
  fillInputs();
  status('Saved on this computer');
}

start().catch((e) => {
  document.body.prepend(el('p', {class: 'notice', textContent: 'Calculus Lab could not start: ' + e.message}));
});
