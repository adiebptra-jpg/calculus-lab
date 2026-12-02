// 3D graph geometry for z = f(x, y): sampling, camera projection and the
// painter's order (far faces first). Pure: `f` is any (x, y) => number, so this
// file is tested without the maths engine or a window (tests/app/surface.test.mjs).
//
// World box: x and y run over [−r, r], z over the sampled range; all three are
// scaled to [−1, 1] so every surface fills the same cube on screen.

export const SURFACE_STEPS = 40; // 41 × 41 points, 1600 faces: smooth and fast on any PC
export const MAX_RANGE = 1000;

/** "3" → 3; anything not a positive number up to 1000 → null. */
export function parseRange(text) {
  const r = Number(String(text ?? '').trim().replace(',', '.').replace('−', '-'));
  return Number.isFinite(r) && r > 0 && r <= MAX_RANGE ? r : null;
}

/** Value of `sorted` at quantile q (0…1). */
const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];

/**
 * Sample f on an (n+1) × (n+1) grid over [−r, r]². Spikes near poles (1/x…)
 * would flatten everything else, so the visible z range is the 2nd–98th
 * percentile; faces far outside it are left out.
 */
export function sampleSurface(f, r, n = SURFACE_STEPS) {
  const size = n + 1;
  const z = new Float64Array(size * size);
  const finite = [];
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = -r + (2 * r * i) / n, y = -r + (2 * r * j) / n;
      let v;
      try { v = f(x, y); } catch { v = NaN; }
      z[j * size + i] = Number.isFinite(v) ? v : NaN;
      if (Number.isFinite(v)) finite.push(v);
    }
  }
  if (!finite.length) return {n, r, z, valid: 0, zMin: NaN, zMax: NaN, lo: NaN, hi: NaN};
  finite.sort((a, b) => a - b);
  let lo = quantile(finite, 0.02), hi = quantile(finite, 0.98);
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; } // a flat plane still gets a box
  return {n, r, z, valid: finite.length, zMin: finite[0], zMax: finite[finite.length - 1], lo, hi};
}

/**
 * Camera: yaw turns around the vertical axis, pitch tilts the view from above
 * (positive) or below. Returns a projector from world (x, y, z) to screen.
 */
export function makeCamera({yaw, pitch, zoom}, width, height, sample) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const scale = Math.min(width, height) * 0.3 * zoom;
  const mid = (sample.lo + sample.hi) / 2, half = (sample.hi - sample.lo) / 2;
  /** Normalised box coordinates (each −1…1) → screen point and depth (bigger = farther). */
  const view = (X, Y, Z) => {
    const x1 = X * cy - Y * sy, y1 = X * sy + Y * cy;
    return {x: width / 2 + x1 * scale, y: height / 2 - (Z * cp + y1 * sp) * scale, depth: y1 * cp - Z * sp};
  };
  return {
    view,
    normalise: (x, y, z) => [x / sample.r, y / sample.r, (z - mid) / half],
    project(x, y, z) { return view(...this.normalise(x, y, z)); },
  };
}

const LIGHT = (() => { const l = [-0.45, -0.55, 0.7], m = Math.hypot(...l); return l.map((v) => v / m); })();

/**
 * Faces of the surface, far to near, each with its four screen corners,
 * height t (0 = lowest, 1 = highest, for the colour) and shade (0.5…1).
 */
export function buildMesh(sample, camera) {
  const {n, r, z, lo, hi} = sample;
  const size = n + 1, faces = [];
  const margin = (hi - lo) * 0.6;
  const world = (i, j) => [-r + (2 * r * i) / n, -r + (2 * r * j) / n, z[j * size + i]];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const corners = [world(i, j), world(i + 1, j), world(i + 1, j + 1), world(i, j + 1)];
      if (corners.some(([, , v]) => !Number.isFinite(v) || v < lo - margin || v > hi + margin)) continue;
      const norm = corners.map(([x, y, v]) => camera.normalise(x, y, v));
      const pts = norm.map((p) => camera.view(...p));
      // Normal from the two diagonals, for simple diffuse shading.
      const a = norm[2].map((v, k) => v - norm[0][k]), b = norm[3].map((v, k) => v - norm[1][k]);
      const nx = a[1] * b[2] - a[2] * b[1], ny = a[2] * b[0] - a[0] * b[2], nz = a[0] * b[1] - a[1] * b[0];
      const len = Math.hypot(nx, ny, nz) || 1;
      const lambert = Math.abs((nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / len);
      const avg = (corners[0][2] + corners[1][2] + corners[2][2] + corners[3][2]) / 4;
      faces.push({
        pts: pts.map((p) => [p.x, p.y]),
        depth: (pts[0].depth + pts[1].depth + pts[2].depth + pts[3].depth) / 4,
        t: Math.min(1, Math.max(0, (avg - lo) / (hi - lo))),
        shade: 0.5 + 0.5 * lambert,
      });
    }
  }
  return faces.sort((p, q) => q.depth - p.depth);
}

/** The 12 edges of the bounding cube and where the axis names go, on screen. */
export function boxLines(camera) {
  const c = [-1, 1];
  const corners = c.flatMap((X) => c.flatMap((Y) => c.map((Z) => [X, Y, Z])));
  const edges = [];
  for (let a = 0; a < 8; a++) {
    for (let b = a + 1; b < 8; b++) {
      const diff = corners[a].filter((v, k) => v !== corners[b][k]).length;
      if (diff === 1) edges.push([camera.view(...corners[a]), camera.view(...corners[b])]);
    }
  }
  return {
    edges,
    labels: {x: camera.view(1.25, -1, -1), y: camera.view(-1, 1.25, -1), z: camera.view(-1, -1, 1.25)},
  };
}
