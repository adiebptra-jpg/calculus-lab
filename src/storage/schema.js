// Calculus Lab project format, version 1. Pure JavaScript: runs in the
// renderer, the Electron main process and the tests. Specification:
// docs/PROJECT-FORMAT.md. Arc Lab will import exactly this format (DATA-04).

export const FORMAT = 'calculus-lab.project';
export const FORMAT_VERSION = 3; // v2: up to 6 curves + intersections; v3: 3D graph (mode, surface, camera)

export const LIMITS = Object.freeze({
  fileBytes: 2 * 1024 * 1024, // a single project file, import included
  name: 120,
  notes: 20000,
  expression: 600,
  field: 120, // short inputs: bounds, points, triangle values
  matrixSize: 8,
  matrixCell: 60,
  curves: 6,
});

export const WORKSPACES = ['functions', 'algebra', 'matrix', 'trig'];
const FUNCTION_OPERATIONS = ['evaluate', 'derivative', 'antiderivative', 'integral', 'limit'];
const DIRECTIONS = ['both', 'left', 'right'];
const ID = /^[a-z0-9][a-z0-9-]{7,63}$/; // also safe as a file name
const VERSION = /^\d+\.\d+\.\d+$/;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function fail(path, message) {
  throw Error(`Invalid project (${path}): ${message}`);
}
function text(value, max, path) {
  if (typeof value !== 'string') fail(path, 'expected text');
  if (value.length > max) fail(path, `longer than ${max} characters`);
  return value;
}
function oneOf(value, options, path) {
  if (!options.includes(value)) fail(path, `expected one of ${options.join(', ')}`);
  return value;
}
function finite(value, path) {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'expected a finite number');
  return value;
}
function exactKeys(obj, keys, path) {
  if (!isObject(obj)) fail(path, 'expected an object');
  for (const k of Object.keys(obj)) if (!keys.includes(k)) fail(path, `unknown field "${k}"`);
  for (const k of keys) if (!(k in obj)) fail(path, `missing field "${k}"`);
}

/** 3D graph settings of the Functions workspace (format v3). */
export function defaultSurface() {
  return {
    mode: '2d',
    surface: {expression: 'sin(x)*cos(y)', range: '3'},
    camera: {yaw: -0.65, pitch: 0.55, zoom: 1},
  };
}

export function defaultWorkspaces() {
  return {
    functions: {
      curves: [{expression: 'x^2 - 4', min: '', max: ''}],
      active: 0,
      operation: 'evaluate',
      angle: 'rad',
      inputs: {x: '1', a: '0', b: '2', point: '2', direction: 'both'},
      view: {cx: 0, cy: 0, span: 10},
      intersections: {show: false, from: '-5', to: '5'},
      ...defaultSurface(),
    },
    algebra: {expression: '(x^2 - 4)/(x - 2)'},
    matrix: {operation: 'determinant', a: [['1', '2'], ['3', '4']], b: [['1', '0'], ['0', '1']]},
    trig: {caseId: 'sas', angleUnit: 'deg', raw: {b: '7', c: '10', A: '50'}},
  };
}

function validateMatrix(m, path) {
  if (!Array.isArray(m) || m.length < 1 || m.length > LIMITS.matrixSize) fail(path, 'expected 1–8 rows');
  const cols = Array.isArray(m[0]) ? m[0].length : 0;
  if (cols < 1 || cols > LIMITS.matrixSize) fail(path, 'expected 1–8 columns');
  m.forEach((row, i) => {
    if (!Array.isArray(row) || row.length !== cols) fail(`${path}[${i}]`, 'rows must have equal length');
    row.forEach((cell, j) => text(cell, LIMITS.matrixCell, `${path}[${i}][${j}]`));
  });
}

function validateWorkspaces(w) {
  exactKeys(w, WORKSPACES, 'workspaces');
  const f = w.functions;
  exactKeys(f, ['curves', 'active', 'operation', 'angle', 'inputs', 'view', 'intersections', 'mode', 'surface', 'camera'], 'functions');
  if (!Array.isArray(f.curves) || f.curves.length < 1 || f.curves.length > LIMITS.curves) fail('functions.curves', `expected 1–${LIMITS.curves} curves`);
  f.curves.forEach((c, i) => {
    exactKeys(c, ['expression', 'min', 'max'], `functions.curves[${i}]`);
    text(c.expression, LIMITS.expression, `functions.curves[${i}].expression`);
    text(c.min, LIMITS.field, `functions.curves[${i}].min`);
    text(c.max, LIMITS.field, `functions.curves[${i}].max`);
  });
  if (!Number.isInteger(f.active) || f.active < 0 || f.active >= f.curves.length) fail('functions.active', 'must point to an existing curve');
  exactKeys(f.intersections, ['show', 'from', 'to'], 'functions.intersections');
  if (typeof f.intersections.show !== 'boolean') fail('functions.intersections.show', 'expected true or false');
  text(f.intersections.from, LIMITS.field, 'functions.intersections.from');
  text(f.intersections.to, LIMITS.field, 'functions.intersections.to');
  oneOf(f.operation, FUNCTION_OPERATIONS, 'functions.operation');
  oneOf(f.angle, ['rad', 'deg'], 'functions.angle');
  exactKeys(f.inputs, ['x', 'a', 'b', 'point', 'direction'], 'functions.inputs');
  for (const k of ['x', 'a', 'b', 'point']) text(f.inputs[k], LIMITS.field, `functions.inputs.${k}`);
  oneOf(f.inputs.direction, DIRECTIONS, 'functions.inputs.direction');
  exactKeys(f.view, ['cx', 'cy', 'span'], 'functions.view');
  finite(f.view.cx, 'functions.view.cx');
  finite(f.view.cy, 'functions.view.cy');
  if (finite(f.view.span, 'functions.view.span') <= 0) fail('functions.view.span', 'must be positive');
  oneOf(f.mode, ['2d', '3d'], 'functions.mode');
  exactKeys(f.surface, ['expression', 'range'], 'functions.surface');
  text(f.surface.expression, LIMITS.expression, 'functions.surface.expression');
  text(f.surface.range, LIMITS.field, 'functions.surface.range');
  exactKeys(f.camera, ['yaw', 'pitch', 'zoom'], 'functions.camera');
  finite(f.camera.yaw, 'functions.camera.yaw');
  if (Math.abs(finite(f.camera.pitch, 'functions.camera.pitch')) > 1.6) fail('functions.camera.pitch', 'expected −1.6 to 1.6 radians');
  const zoom = finite(f.camera.zoom, 'functions.camera.zoom');
  if (zoom < 0.2 || zoom > 5) fail('functions.camera.zoom', 'expected 0.2 to 5');

  exactKeys(w.algebra, ['expression'], 'algebra');
  text(w.algebra.expression, LIMITS.expression, 'algebra.expression');

  exactKeys(w.matrix, ['operation', 'a', 'b'], 'matrix');
  text(w.matrix.operation, 40, 'matrix.operation');
  validateMatrix(w.matrix.a, 'matrix.a');
  validateMatrix(w.matrix.b, 'matrix.b');

  exactKeys(w.trig, ['caseId', 'angleUnit', 'raw'], 'trig');
  text(w.trig.caseId, 10, 'trig.caseId');
  oneOf(w.trig.angleUnit, ['deg', 'rad'], 'trig.angleUnit');
  if (!isObject(w.trig.raw)) fail('trig.raw', 'expected an object');
  for (const [k, v] of Object.entries(w.trig.raw)) {
    oneOf(k, ['a', 'b', 'c', 'A', 'B', 'C'], 'trig.raw');
    text(v, LIMITS.field, `trig.raw.${k}`);
  }
}

function rejectDangerousKeys(value, depth = 0) {
  if (depth > 12) fail('root', 'nested too deeply');
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') fail('root', `forbidden field "${k}"`);
      rejectDangerousKeys(v, depth + 1);
    }
  }
}

/** Throws a readable error if `project` is not a valid project of the current format. */
export function validateProject(project) {
  rejectDangerousKeys(project);
  exactKeys(
    project,
    ['format', 'formatVersion', 'id', 'name', 'createdAt', 'savedAt', 'revision', 'engineVersion', 'activeWorkspace', 'workspaces', 'notes'],
    'root',
  );
  if (project.format !== FORMAT) fail('format', `expected "${FORMAT}"`);
  if (project.formatVersion !== FORMAT_VERSION) fail('formatVersion', `expected ${FORMAT_VERSION}`);
  if (typeof project.id !== 'string' || !ID.test(project.id)) fail('id', 'expected 8–64 lowercase letters, digits or dashes');
  if (!text(project.name, LIMITS.name, 'name').trim()) fail('name', 'must not be empty');
  for (const k of ['createdAt', 'savedAt']) {
    if (typeof project[k] !== 'string' || Number.isNaN(Date.parse(project[k]))) fail(k, 'expected an ISO date');
  }
  if (!Number.isInteger(project.revision) || project.revision < 0) fail('revision', 'expected a whole number ≥ 0');
  if (typeof project.engineVersion !== 'string' || !VERSION.test(project.engineVersion)) fail('engineVersion', 'expected MAJOR.MINOR.PATCH');
  oneOf(project.activeWorkspace, WORKSPACES, 'activeWorkspace');
  validateWorkspaces(project.workspaces);
  text(project.notes, LIMITS.notes, 'notes');
  return project;
}

/** A fresh, valid project. `id` and `now` are injectable for tests. */
export function createProject({name = 'Untitled project', engineVersion, id, now = new Date()}) {
  const iso = now.toISOString();
  return validateProject({
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    id: id ?? globalThis.crypto.randomUUID(),
    name,
    createdAt: iso,
    savedAt: iso,
    revision: 0,
    engineVersion,
    activeWorkspace: 'functions',
    workspaces: defaultWorkspaces(),
    notes: '',
  });
}

/** Parse JSON text into a validated project. Upgrades older formats here. */
export function parseProject(json) {
  if (typeof json !== 'string') throw Error('Expected project text.');
  if (new TextEncoder().encode(json).length > LIMITS.fileBytes) throw Error('Project file is larger than 2 MB.');
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    throw Error('This file is not valid JSON.');
  }
  return validateProject(migrate(data));
}

/**
 * Upgrade older formats one step at a time. Never drops user input.
 * v1 → v2: the single Functions expression becomes curve f1.
 * v2 → v3: Functions gains the 3D graph (mode, surface, camera); 2D is kept as it was.
 */
export function migrate(data) {
  if (!isObject(data) || data.format !== FORMAT) return data; // validation reports it
  let p = data;
  if (p.formatVersion === 1) {
    rejectDangerousKeys(p);
    const f = isObject(p.workspaces) && isObject(p.workspaces.functions) ? p.workspaces.functions : null;
    if (f && 'expression' in f) {
      const {expression, ...rest} = f;
      p = {
        ...p,
        formatVersion: 2,
        workspaces: {
          ...p.workspaces,
          functions: {...rest, curves: [{expression, min: '', max: ''}], active: 0, intersections: {show: false, from: '-5', to: '5'}},
        },
      };
    }
  }
  if (p.formatVersion === 2) {
    rejectDangerousKeys(p);
    const f = isObject(p.workspaces) && isObject(p.workspaces.functions) ? p.workspaces.functions : null;
    if (f && !('mode' in f)) {
      p = {...p, formatVersion: 3, workspaces: {...p.workspaces, functions: {...f, ...defaultSurface()}}};
    }
  }
  return p;
}

export function serializeProject(project) {
  return JSON.stringify(validateProject(project), null, 2) + '\n';
}

/**
 * True when results were last computed by a different engine version, so the
 * UI must label them "computed with engine X" until recalculated (DATA-03).
 */
export function isFromOtherEngine(project, engineVersion) {
  return project.engineVersion !== engineVersion;
}
