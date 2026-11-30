// Temporary UI for Tahap 1. Its only jobs: read inputs into the project
// state, ask src/app for results, and draw them. All maths lives in
// src/core; all file access lives in electron/; all texts live in
// src/app/i18n. This file will be replaced by the Figma design.
//
// Safety rule (SAFE-03): never use innerHTML. Text goes in with textContent.
import {createState} from '../app/state.js';
import {runFunctions, plotFunction, validateFunction} from '../app/workspaces/functions.js';
import {runAlgebra, validateAlgebra} from '../app/workspaces/algebra.js';
import {runMatrix, resizeMatrix, MATRIX_OPERATIONS, NEEDS_B} from '../app/workspaces/matrix.js';
import {runTrig, TRIANGLE_CASES} from '../app/workspaces/trig.js';
import {samplePolylines, viewBounds, toScreen, gridTicks} from '../app/graph.js';
import {createTranslator, msg, LANGUAGES, DEFAULT_LANGUAGE} from '../app/i18n/index.js';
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

// ---------------------------------------------------------------- language
// The language and theme are viewer preferences, not project data.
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
let saveTimer = null;
let saving = Promise.resolve();
let lastStatus = null; // {message, isError} — kept so it can be re-translated
const results = {functions: null, algebra: null, matrix: null, trig: null};

// ---------------------------------------------------------------- status
function status(message, isError = false) {
  lastStatus = {message, isError};
  $('saveStatus').textContent = t(message);
  $('saveStatus').style.color = isError ? 'var(--error)' : '';
}

// ---------------------------------------------------------------- projects
let projectItems = [];
async function refreshProjectList(selectedId) {
  projectItems = await api.projects.list();
  renderProjectList(selectedId ?? state?.project.id);
  return projectItems;
}
function renderProjectList(selectedId) {
  $('projectSelect').replaceChildren(
    ...projectItems.map((p) => el('option', {value: p.id, textContent: p.error ? t('project.damaged', {name: p.name}) : p.name})),
  );
  if (selectedId) $('projectSelect').value = selectedId;
}

async function openProject(id) {
  await flushSave();
  try {
    const {project, recovered} = await api.projects.load(id);
    state.load(project);
    fillInputs();
    status(recovered ? msg('status.recovered') : msg('status.saved'), recovered);
  } catch (e) {
    status(msg('status.openFailed', {error: apiError(e)}), true);
    $('projectSelect').value = state.project.id;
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

// ---------------------------------------------------------------- workspaces
function showWorkspace(name) {
  for (const tab of document.querySelectorAll('[data-workspace]')) tab.setAttribute('aria-selected', String(tab.dataset.workspace === name));
  for (const ws of ['functions', 'algebra', 'matrix', 'trig']) $('ws-' + ws).hidden = ws !== name;
  if (name === 'functions') drawGraph();
}

/** Put the project's inputs into the form, then calculate everything. */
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
  updateOperationFields();
  renderMatrixInputs();
  renderTrigFields();
  showEngineNotice();
  calculateAll(); // fix 1: an opened project shows its results right away
  checkInputs();
  showWorkspace(activeWorkspace);
}

const calculators = {
  functions: () => runFunctions(state.project.workspaces.functions),
  algebra: () => runAlgebra(state.project.workspaces.algebra),
  matrix: () => runMatrix(state.project.workspaces.matrix),
  trig: () => runTrig(state.project.workspaces.trig),
};
const renderers = {functions: renderFunctions, algebra: renderAlgebra, matrix: renderMatrixResult, trig: renderTrigResult};

function calculate(workspace) {
  results[workspace] = calculators[workspace]();
  renderers[workspace](results[workspace]);
}
function calculateAll() {
  for (const ws of Object.keys(calculators)) calculate(ws);
}
function rerenderResults() {
  for (const [ws, r] of Object.entries(results)) if (r) renderers[ws](r);
}
const errorBox = (box, error) => box.replaceChildren(el('p', {class: 'error', textContent: t(error)}));

// Fix 3: show input problems while typing (after a short pause).
let checkTimer = null;
function scheduleCheck() {
  clearTimeout(checkTimer);
  checkTimer = setTimeout(checkInputs, 500);
}
function checkInputs() {
  const fnProblem = validateFunction(state.project.workspaces.functions);
  const algProblem = validateAlgebra(state.project.workspaces.algebra);
  $('fnInputError').textContent = fnProblem ? t(fnProblem) : '';
  $('algInputError').textContent = algProblem ? t(algProblem) : '';
  $('fnExpression').setAttribute('aria-invalid', String(!!fnProblem));
  $('algExpression').setAttribute('aria-invalid', String(!!algProblem));
}

// Functions -------------------------------------------------------------
function updateOperationFields() {
  const op = $('fnOperation').value;
  for (const row of document.querySelectorAll('#ws-functions [data-for]')) row.hidden = !row.dataset.for.split(' ').includes(op);
}

function renderFunctions(result) {
  const box = $('fnResult');
  if (!result.ok) return errorBox(box, result.error);
  box.replaceChildren(
    ...result.lines.flatMap((l) => [
      el('div', {class: 'line'}, el('b', {textContent: t(l.label)}), el('span', {class: 'formula', textContent: `${l.approximate ? '≈' : '='} ${t(l.value)}`})),
      ...l.details.map((d) => el('p', {class: 'detail', textContent: t(d)})),
    ]),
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
  // Fix 2: say why there is no curve instead of staying silent.
  const {f, reason} = plotFunction(state.project.workspaces.functions);
  const message = $('graphMessage');
  message.hidden = !reason;
  message.textContent = reason ? t(reason) : '';
  message.classList.toggle('problem', !!reason && reason.key !== 'graph.empty');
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
  if (!r.ok) return errorBox(box, r.error);
  box.replaceChildren(
    el('div', {class: 'line'}, el('b', {textContent: t('alg.result')}), el('span', {class: 'formula', textContent: '= ' + r.result})),
    r.conditions.length ? el('p', {class: 'detail', textContent: t('alg.validWhere', {conditions: r.conditions.map((c) => `${c} ≠ 0`).join(', ')})}) : null,
    r.hasFunctions ? el('p', {class: 'detail', textContent: t('alg.functionsKept')}) : null,
    el('details', {}, el('summary', {textContent: t('alg.steps')}),
      el('ol', {}, ...r.steps.map((s) => el('li', {}, el('span', {textContent: s.title + ': '}), el('code', {textContent: s.source}))))),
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
            'aria-label': t('mx.cellAria', {name: upper, row: i + 1, col: j + 1}),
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
  if (!r.ok) return errorBox(box, r.error);
  const note = t('mx.stepsNote');
  box.replaceChildren(
    el('div', {class: 'line'}, el('b', {textContent: t(r.title)}), r.scalar !== undefined ? el('span', {class: 'formula', textContent: '= ' + r.scalar}) : null),
    r.matrix ? matrixTable(r.matrix) : null,
    el('p', {class: 'detail', textContent: t(r.note)}),
    el('details', {}, el('summary', {textContent: t('mx.steps', {count: r.steps.length})}),
      note ? el('p', {class: 'detail', textContent: note}) : null,
      el('ol', {}, ...r.steps.map((s) => el('li', {}, el('div', {textContent: s.title}), s.detail ? el('p', {class: 'detail', textContent: s.detail}) : null, s.matrix ? matrixTable(s.matrix) : null)))),
  );
}

// Trig ------------------------------------------------------------------
function renderTrigFields() {
  const tr = state.project.workspaces.trig;
  const config = TRIANGLE_CASES[tr.caseId];
  const unit = tr.angleUnit === 'rad' ? 'rad' : '°';
  $('trFields').replaceChildren(
    ...(config?.fields ?? []).map((k) =>
      el('label', {textContent: k === k.toUpperCase() ? t('tr.angleField', {name: k, unit}) : t('tr.sideField', {name: k})},
        el('input', {
          value: tr.raw[k] ?? '',
          maxLength: 120,
          placeholder: k === k.toUpperCase() && unit === 'rad' ? t('tr.radPlaceholder') : '',
          oninput: (e) => { state.update('trig', (s) => ({...s, raw: {...s.raw, [k]: e.target.value}})); scheduleSave(); },
        }),
      ),
    ),
  );
}
function renderTrigResult(r) {
  const box = $('trResult');
  if (!r.ok) return errorBox(box, r.error);
  const unit = r.angleUnit === 'rad' ? ' rad' : '°';
  box.replaceChildren(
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

// ---------------------------------------------------------------- language
function fillSelect(select, entries) {
  const current = select.value;
  select.replaceChildren(...entries.map(([value, label]) => el('option', {value, textContent: label})));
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
  renderProjectList(state.project.id);
  renderMatrixInputs();
  renderTrigFields();
  showEngineNotice();
  rerenderResults();
  checkInputs();
  drawGraph();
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
  bindInput('fnExpression', 'functions', (w, v) => ({...w, expression: v}), () => { drawGraph(); scheduleCheck(); });
  $('fnAngle').addEventListener('change', (e) => { state.update('functions', (w) => ({...w, angle: e.target.value})); scheduleSave(); drawGraph(); });
  $('fnOperation').addEventListener('change', (e) => { state.update('functions', (w) => ({...w, operation: e.target.value})); scheduleSave(); updateOperationFields(); });
  for (const [id, key] of [['fnX', 'x'], ['fnA', 'a'], ['fnB', 'b'], ['fnPoint', 'point']]) bindInput(id, 'functions', (w, v) => ({...w, inputs: {...w.inputs, [key]: v}}));
  $('fnDirection').addEventListener('change', (e) => { state.update('functions', (w) => ({...w, inputs: {...w.inputs, direction: e.target.value}})); scheduleSave(); });
  $('fnCalculate').addEventListener('click', () => calculate('functions'));
  $('fnExpression').addEventListener('keydown', (e) => e.key === 'Enter' && calculate('functions'));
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
  // Trig
  $('trCase').addEventListener('change', (e) => {
    const config = TRIANGLE_CASES[e.target.value];
    state.update('trig', (s) => ({...s, caseId: e.target.value, raw: Object.fromEntries(config.fields.map((k) => [k, String(config.defaults[k])]))}));
    scheduleSave();
    renderTrigFields();
  });
  $('trUnit').addEventListener('change', (e) => { state.update('trig', (s) => ({...s, angleUnit: e.target.value})); scheduleSave(); renderTrigFields(); });
  $('trSolve').addEventListener('click', () => calculate('trig'));
  // Notes
  $('notes').addEventListener('input', (e) => { state.set('notes', e.target.value); scheduleSave(); });
  // Project bar
  $('projectSelect').addEventListener('change', (e) => openProject(e.target.value));
  $('newProject').addEventListener('click', async () => {
    await flushSave();
    const p = await api.projects.create(t('project.new', {date: new Date().toLocaleDateString(translator.language)}));
    await refreshProjectList(p.id);
    await openProject(p.id);
  });
  $('saveProject').addEventListener('click', () => saveNow());
  $('exportProject').addEventListener('click', async () => {
    await flushSave();
    const r = await api.projects.exportFile(state.project.id).catch((e) => ({error: apiError(e)}));
    if (r.error) status(msg('status.exportFailed', {error: r.error}), true);
    else status(msg(r.cancelled ? 'status.exportCancelled' : 'status.exported'));
  });
  $('importProject').addEventListener('click', async () => {
    const r = await api.projects.importFile().catch((e) => ({error: apiError(e)}));
    if (r.error) return status(msg('status.importRefused', {error: r.error}), true);
    if (r.cancelled) return;
    await refreshProjectList(r.project.id);
    await openProject(r.project.id);
    status(msg('status.imported'));
  });
  $('deleteProject').addEventListener('click', async () => {
    await flushSave();
    const r = await api.projects.remove(state.project.id).catch((e) => ({error: apiError(e)}));
    if (r.cancelled) return;
    if (r.error) return status(r.error, true);
    const items = await refreshProjectList();
    const next = items.find((p) => !p.error);
    if (next) await openProject(next.id);
    else { const p = await api.projects.create(t('project.first')); await refreshProjectList(p.id); await openProject(p.id); }
    status(msg('status.trashed'));
  });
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
 * Fix 5: open the newest readable project. If none can be opened (all files
 * damaged and without a usable .bak), start a new project instead of stopping.
 * Damaged files are left untouched in the projects folder.
 */
async function openFirstProject() {
  let items = await refreshProjectList();
  if (!items.length) {
    await api.projects.create(t('project.first'));
    items = await refreshProjectList();
  }
  for (const item of items) {
    try {
      return {...(await api.projects.load(item.id)), fresh: false};
    } catch {
      /* try the next one */
    }
  }
  const created = await api.projects.create(t('project.first'));
  await refreshProjectList(created.id);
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
  wire();
  renderProjectList(project.id);
  applyLanguage();
  fillInputs();
  if (fresh) status(msg('status.freshStart'), true);
  else status(recovered ? msg('status.recovered') : msg('status.saved'), recovered);
}

start().catch((e) => {
  document.body.prepend(el('p', {class: 'notice', textContent: t('start.failed', {error: apiError(e)})}));
});
