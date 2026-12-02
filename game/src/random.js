// Seeded RNG (mulberry32) so screenshot scenes are deterministic.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Catmull-Rom closed-loop sampling of control points.
export function sampleLoop(points, perSegment) {
  const n = points.length;
  const out = [];
  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < perSegment; s += 1) {
      const t = s / perSegment;
      out.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t)]);
    }
  }
  return out;
}

// Cumulative distances along a sampled loop; returns {pts, cum, total}.
export function buildLoop(points, perSegment) {
  const pts = sampleLoop(points, perSegment);
  const cum = [0];
  for (let i = 1; i <= pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { pts, cum, total: cum[pts.length] };
}

// Heading (radians) of the loop at sample index i.
export function loopHeading(loop, i) {
  const n = loop.pts.length;
  const a = loop.pts[i];
  const b = loop.pts[(i + 1) % n];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

// Nearest sample index to (x, y) — coarse scan then refine around the best.
export function nearestIndex(loop, x, y, hint) {
  const n = loop.pts.length;
  let best = hint ?? 0;
  let bestD = Infinity;
  const step = 8;
  for (let i = 0; i < n; i += step) {
    const p = loop.pts[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -step; k <= step; k += 1) {
    const i = (best + k + n) % n;
    const p = loop.pts[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
