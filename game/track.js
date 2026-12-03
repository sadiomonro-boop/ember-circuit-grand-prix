// track.js — Ember Circuit: centerline geometry, desert backdrop and road art.
// The whole circuit fits in one 1280x720 frame so the track shape reads in a
// single screenshot. All geometry is derived from one closed Catmull-Rom loop.

export const TRACK_HALF_WIDTH = 44;
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Control points, clockwise from the start/finish straight. The loop has one
// long bottom straight, a sweeping right side, an S-curve across the top and
// a tight hairpin on the left that rewards braking early.
const CONTROL = [
  [560, 648], [900, 648], [1120, 620], [1180, 480], [1150, 320],
  [1060, 210], [880, 175], [760, 235], [640, 175], [470, 185],
  [320, 230], [230, 300], [150, 430], [240, 545], [380, 600],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) + (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function buildTrack() {
  const raw = [];
  const n = CONTROL.length;
  const per = 40;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      raw.push({ x: catmull(p0[0], p1[0], p2[0], p3[0], t), y: catmull(p0[1], p1[1], p2[1], p3[1], t) });
    }
  }
  const count = raw.length;
  const samples = raw.map((p, i) => {
    const prev = raw[(i - 1 + count) % count];
    const next = raw[(i + 1) % count];
    const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    const ahead = raw[(i + 24) % count];
    const aheadAngle = Math.atan2(
      raw[(i + 25) % count].y - ahead.y, raw[(i + 25) % count].x - ahead.x);
    const curv = Math.abs(normAngle(aheadAngle - angle));
    return { x: p.x, y: p.y, angle, curv };
  });
  // Cumulative length for progress display.
  let length = 0;
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return { samples, count, length, startIndex: 0 };
}

// Nearest centerline sample to (x, y), searching a window around `hint` so
// it stays O(1) per car per frame. Falls back to a full scan on bad hints.
export function nearestSample(track, x, y, hint) {
  const { samples, count } = track;
  const base = ((hint | 0) % count + count) % count;
  let best = base;
  let bestD = Infinity;
  const span = 48;
  for (let k = -span; k <= span; k++) {
    const i = (((base + k) % count) + count) % count;
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 120 * 120) {
    for (let i = 0; i < count; i++) {
      const s = samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  // A car cannot travel more than ~30 samples in one frame; a bigger jump
  // means the nearest-sample search latched onto the wrong leg of the track
  // (the hairpin legs run close together), so keep the continuous index.
  let delta = best - base;
  if (delta > count / 2) delta -= count;
  if (delta < -count / 2) delta += count;
  if (Math.abs(delta) > 30) return base;
  return best;
}

// Distance from (x, y) to the centerline plus the outward normal, so cars can
// be clamped back onto the road after a wall scrape.
export function trackDistance(track, x, y, hint) {
  const i = nearestSample(track, x, y, hint);
  const s = track.samples[i];
  const dx = x - s.x;
  const dy = y - s.y;
  const dist = Math.hypot(dx, dy);
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  const side = (dx * nx + dy * ny) >= 0 ? 1 : -1;
  return { index: i, dist, nx: nx * side, ny: ny * side, side, angle: s.angle };
}

// Deterministic pseudo-random helper so the scenery never shifts between runs.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DECOR = (() => {
  const rnd = mulberry32(20261202);
  const blobs = [];
  for (let i = 0; i < 26; i++) {
    blobs.push({ x: 40 + rnd() * 1200, y: 80 + rnd() * 600, r: 30 + rnd() * 70, tone: rnd() });
  }
  const rocks = [];
  for (let i = 0; i < 40; i++) {
    rocks.push({ x: 30 + rnd() * 1220, y: 75 + rnd() * 620, r: 2 + rnd() * 5, tone: rnd() });
  }
  const cacti = [];
  for (let i = 0; i < 14; i++) {
    cacti.push({ x: 40 + rnd() * 1200, y: 90 + rnd() * 590, s: 0.7 + rnd() * 0.8 });
  }
  return { blobs, rocks, cacti };
})();

// Full-scan nearest sample with no continuity clamp, for one-off lookups
// (scenery placement, staged screenshots) where the hint is meaningless.
export function nearestSampleAbsolute(track, x, y) {
  const { samples, count } = track;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < count; i++) {
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function drawBackdrop(ctx, track) {
  // Filter the scenery once per track so nothing ever sits on the road.
  if (!track._decor) {
    const clear = (x, y, margin) => {
      const s = track.samples[nearestSampleAbsolute(track, x, y)];
      return Math.hypot(s.x - x, s.y - y) >= TRACK_HALF_WIDTH + margin;
    };
    track._decor = {
      blobs: DECOR.blobs.filter((b) => clear(b.x, b.y, 70)),
      rocks: DECOR.rocks.filter((r) => clear(r.x, r.y, 24)),
      cacti: DECOR.cacti.filter((c) => clear(c.x, c.y, 30)),
    };
  }
  const decor = track._decor;
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, '#e3b06a');
  g.addColorStop(0.55, '#d9a054');
  g.addColorStop(1, '#c98d43');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Soft dune shading, kept well clear of the road.
  for (const b of decor.blobs) {
    ctx.fillStyle = b.tone > 0.5 ? 'rgba(120, 70, 20, 0.10)' : 'rgba(255, 220, 150, 0.10)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.r, b.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of decor.rocks) {
    ctx.fillStyle = r.tone > 0.5 ? 'rgba(90, 55, 25, 0.35)' : 'rgba(70, 45, 20, 0.30)';
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cacti and tyre stacks as corner landmarks.
  ctx.strokeStyle = '#3f7a34';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const c of decor.cacti) {
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x, c.y - 22 * c.s);
    ctx.moveTo(c.x, c.y - 8 * c.s);
    ctx.lineTo(c.x - 8 * c.s, c.y - 14 * c.s);
    ctx.moveTo(c.x, c.y - 12 * c.s);
    ctx.lineTo(c.x + 8 * c.s, c.y - 18 * c.s);
    ctx.stroke();
  }
}

function tracePath(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track.samples[0].x, track.samples[0].y);
  for (let i = 1; i < track.count; i++) ctx.lineTo(track.samples[i].x, track.samples[i].y);
  ctx.closePath();
}

export function drawTrack(ctx, track) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Red/white kerb ring.
  ctx.setLineDash([26, 26]);
  ctx.lineWidth = 100;
  ctx.strokeStyle = '#d84545';
  tracePath(ctx, track);
  ctx.stroke();
  ctx.lineDashOffset = 26;
  ctx.strokeStyle = '#f4ead2';
  tracePath(ctx, track);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  // Asphalt.
  ctx.lineWidth = 88;
  ctx.strokeStyle = '#3d434f';
  tracePath(ctx, track);
  ctx.stroke();
  ctx.lineWidth = 82;
  ctx.strokeStyle = '#454c5b';
  tracePath(ctx, track);
  ctx.stroke();
  // Faint centre dashes.
  ctx.setLineDash([16, 26]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  tracePath(ctx, track);
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx, track);
}

export function drawStartLine(ctx, track) {
  const s = track.samples[track.startIndex];
  const sq = 11;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  for (let i = -4; i < 4; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = ((i + j) % 2 + 2) % 2 === 0 ? '#111318' : '#f5f2e8';
      ctx.fillRect(i * sq, -sq + j * sq, sq, sq);
    }
  }
  ctx.restore();
  // "START" painted on the road just past the line, dark-edged so it reads
  // on both the asphalt and the chequers.
  ctx.save();
  ctx.translate(s.x + 78, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.strokeText('START', 0, 0);
  ctx.fillText('START', 0, 0);
  ctx.restore();
}
