// render.js — world drawing plus the skid marks, sparks and dust that make
// speed, drift and scrapes read without any sound.

import { drawBackdrop, drawTrack } from './track.js';
import { drawCar } from './car.js';

export function createFx() {
  return { skids: [], sparks: [], dust: [] };
}

export function addSkid(fx, x, y, angle) {
  fx.skids.push({ x, y, angle, life: 1 });
  if (fx.skids.length > 500) fx.skids.splice(0, fx.skids.length - 500);
}

export function addSparks(fx, x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 160;
    fx.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 });
  }
}

export function addDust(fx, x, y) {
  fx.dust.push({ x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, r: 4 + Math.random() * 6, life: 0.7 });
  if (fx.dust.length > 120) fx.dust.splice(0, fx.dust.length - 120);
}

export function updateFx(fx, dt) {
  for (const s of fx.skids) s.life -= dt * 0.12;
  fx.skids = fx.skids.filter((s) => s.life > 0);
  for (const p of fx.sparks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    p.life -= dt;
  }
  fx.sparks = fx.sparks.filter((p) => p.life > 0);
  for (const d of fx.dust) {
    d.r += dt * 14;
    d.life -= dt;
  }
  fx.dust = fx.dust.filter((d) => d.life > 0);
}

function drawFx(ctx, fx) {
  // Skid marks: short dark dashes laid along the drift, thick enough to
  // read when the screenshot is shrunk to contact-sheet size.
  ctx.strokeStyle = 'rgba(20, 18, 22, 0.75)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const s of fx.skids) {
    ctx.globalAlpha = Math.min(1, s.life);
    ctx.beginPath();
    ctx.moveTo(s.x - Math.cos(s.angle) * 6, s.y - Math.sin(s.angle) * 6);
    ctx.lineTo(s.x + Math.cos(s.angle) * 6, s.y + Math.sin(s.angle) * 6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const d of fx.dust) {
    ctx.fillStyle = `rgba(214, 178, 120, ${Math.max(0, d.life * 0.55)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of fx.sparks) {
    ctx.fillStyle = `rgba(255, 200, 80, ${Math.max(0, p.life * 2)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Draw order: desert, road, skid marks and dust, rivals, player on top.
export function drawWorld(ctx, track, cars, player, fx) {
  drawBackdrop(ctx, track);
  drawTrack(ctx, track);
  drawFx(ctx, fx);
  for (const c of cars) {
    if (c !== player) drawCar(ctx, c, false);
  }
  drawCar(ctx, player, true);
}
