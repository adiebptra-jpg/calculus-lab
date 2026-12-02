// 3D graph of the Functions tab: z = f(x, y) drawn on a canvas, coloured by
// height and shaded, inside a box. Drag to turn, scroll to zoom. The geometry
// lives in src/app/surface.js; this file only draws and listens to the mouse.
import {app, $, t, fill, errorBox} from './context.js';
import {makeCamera, buildMesh, boxLines, SURFACE_STEPS} from '../app/surface.js';
import {plotSurface} from '../app/workspaces/functions.js';
import {pretty, roundNumbers, formatNumber} from '../app/format.js';
import {resultCard, stepCard} from './parts.js';
import {bindPreview} from './math-view.js';

const ws = () => app.state.project.workspaces.functions;
let result = null;
let updatePreview = () => {};
let frame = 0;

export function calculateSurface() {
  result = plotSurface(ws());
  renderSurfaceResult();
  drawSurface();
}

/** Cards under the graph and the explanation on the right. */
export function renderSurfaceResult() {
  if (!result) return;
  if (!result.ok) {
    errorBox($('fnResult'), result.error);
    fill($('fnSteps'));
    return;
  }
  const {sample} = result, r = roundNumbers(String(sample.r));
  const total = (SURFACE_STEPS + 1) ** 2;
  fill($('fnResult'),
    resultCard(t('fn3d.zMin'), `≈ ${formatNumber(sample.zMin)}`),
    resultCard(t('fn3d.zMax'), `≈ ${formatNumber(sample.zMax)}`),
    resultCard(t('fn3d.rangeCard'), `±${r}`),
    resultCard(t('fn3d.points'), `${sample.valid} / ${total}`),
  );
  fill($('fnSteps'),
    stepCard(1, t('fn3d.step.surface'), `z = ${pretty(ws().surface.expression)}`),
    stepCard(2, t('fn3d.step.sample'), t('fn3d.step.sampleMath', {n: SURFACE_STEPS + 1, r: pretty(`-${r}`), rr: r}),
      sample.valid < total ? t('fn3d.step.holes', {count: total - sample.valid}) : ''),
    stepCard(3, t('fn3d.step.colour'), '', t('fn3d.step.colourNote')),
    stepCard(4, t('fn3d.step.turn'), '', t('fn3d.step.turnNote')),
  );
}

const rgb = (hex) => {
  const h = hex.replace('#', '').trim();
  return h.length === 6 ? [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)) : [128, 128, 128];
};

/** Paint the surface (or nothing when hidden or invalid). */
export function drawSurface() {
  const canvas = $('graph3d');
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height || !app.state || ws().mode !== '3d') return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (!result?.ok) return;
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();
  const camera = makeCamera(ws().camera, width, height, result.sample);
  const box = boxLines(camera);
  // Box first (faces drawn over it look like they sit inside).
  ctx.strokeStyle = color('--track');
  ctx.lineWidth = 1;
  for (const [a, b] of box.edges) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  // Faces far → near, coloured from low (curve 2) to high (curve 1), shaded by the light.
  const low = rgb(color('--curve-2')), high = rgb(color('--curve-1'));
  ctx.lineWidth = 0.5;
  ctx.strokeStyle = color('--track');
  for (const f of buildMesh(result.sample, camera)) {
    const c = low.map((v, k) => Math.round((v + (high[k] - v) * f.t) * f.shade));
    ctx.fillStyle = `rgb(${c[0]} ${c[1]} ${c[2]} / 0.94)`;
    ctx.beginPath();
    f.pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = color('--muted');
  ctx.font = '500 13px Inter, system-ui';
  for (const [name, p] of Object.entries(box.labels)) ctx.fillText(name, p.x - 4, p.y + 4);
}

/** Redraw at most once per frame while dragging. */
const drawSoon = () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(drawSurface);
};

export function fillSurfaceInputs() {
  $('fn3dExpr').value = ws().surface.expression;
  $('fn3dRange').value = ws().surface.range;
  updatePreview();
}

/** `update(change)` stores a change in the project and schedules a save. */
export function wireSurface(update, debounce) {
  updatePreview = bindPreview($('fn3dExpr'), $('fn3dPreview'));
  const recalc = debounce(calculateSurface, 400);
  $('fn3dExpr').addEventListener('input', (e) => { update((w) => ({...w, surface: {...w.surface, expression: e.target.value}})); recalc(); });
  $('fn3dRange').addEventListener('input', (e) => { update((w) => ({...w, surface: {...w.surface, range: e.target.value}})); recalc(); });
  const camera = (change) => { update((w) => ({...w, camera: {...w.camera, ...change(w.camera)}})); drawSoon(); };
  const canvas = $('graph3d');
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = {x: e.clientX, y: e.clientY, cam: {...ws().camera}}; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    camera(() => ({yaw: drag.cam.yaw + (e.clientX - drag.x) * 0.01, pitch: Math.max(-1.5, Math.min(1.5, drag.cam.pitch + (e.clientY - drag.y) * 0.01))}));
  });
  canvas.addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('pointercancel', () => (drag = null));
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); camera((c) => ({zoom: Math.max(0.2, Math.min(5, c.zoom * (e.deltaY > 0 ? 1 / 1.1 : 1.1)))})); }, {passive: false});
  new ResizeObserver(() => drawSurface()).observe(canvas);
  return {
    zoom: (factor) => camera((c) => ({zoom: Math.max(0.2, Math.min(5, c.zoom * factor))})),
    reset: () => camera(() => ({yaw: -0.65, pitch: 0.55, zoom: 1})),
  };
}
