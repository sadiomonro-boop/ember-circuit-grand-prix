// car.js — car bodies, player driving physics and wall scrapes.
// One car is a position, a heading, a scalar speed and a visual slide angle;
// the road is found through track.js so driving always knows where the
// asphalt ends and the desert begins.

import { TRACK_HALF_WIDTH, trackDistance } from './track.js';

export const MAX_SPEED = 330;
export const KMH_PER_PX = 0.55;

export function kmh(speed) {
  return Math.round(Math.abs(speed) * KMH_PER_PX);
}

export function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// def: { name, color, accent, number, shape, pace, lane }
// gridSlot 0..3 places the car on the start grid behind the line.
export function createCar(def, track, gridSlot) {
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  const idx = (((track.count - 12 - row * 18) % track.count) + track.count) % track.count;
  const s = track.samples[idx];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  const side = col === 0 ? -1 : 1;
  return {
    ...def,
    x: s.x + nx * side * 20,
    y: s.y + ny * side * 20,
    angle: s.angle,
    speed: 0,
    slide: 0,
    idx,
    prevIdx: idx,
    lap: 0,
    gate: 0,
    lapTimes: [],
    finished: false,
    finishTime: null,
    offTrack: false,
    drifting: false,
    scraped: false,
    steerVis: 0,
  };
}

export function placeCarAt(car, track, idx, lap, speed) {
  const s = track.samples[((idx % track.count) + track.count) % track.count];
  car.x = s.x;
  car.y = s.y;
  car.angle = s.angle;
  car.speed = speed;
  car.idx = ((idx % track.count) + track.count) % track.count;
  car.prevIdx = car.idx;
  car.lap = lap;
  car.gate = 3;
  car.slide = 0;
}

// Clamp a car back inside the road after it runs wide. Returns true when a
// scrape happened (speed loss + sparks belong to the caller).
export function clampToTrack(car, track) {
  const d = trackDistance(track, car.x, car.y, car.idx);
  const limit = TRACK_HALF_WIDTH + 16;
  if (d.dist > limit) {
    const s = track.samples[d.index];
    car.x = s.x + d.nx * limit;
    car.y = s.y + d.ny * limit;
    car.idx = d.index;
    return true;
  }
  car.idx = d.index;
  return false;
}

// Player physics: throttle, brake/reverse, speed-sensitive steering, drift on
// hard cornering, off-track slowdown and wall scrapes. input is {up, down,
// left, right} booleans. fx collects skid marks, sparks and dust.
export function updatePlayerCar(car, input, track, dt, fx) {
  const wasScraped = car.scraped;
  car.scraped = false;
  const d = trackDistance(track, car.x, car.y, car.idx);
  car.idx = d.index;
  car.offTrack = d.dist > TRACK_HALF_WIDTH + 2;
  const grip = car.offTrack ? 0.45 : 1;
  const topSpeed = car.offTrack ? 90 : MAX_SPEED;

  if (input.up) car.speed += 220 * grip * dt;
  if (input.down) {
    if (car.speed > 8) car.speed -= 460 * dt;
    else car.speed -= 160 * dt; // reverse
  }
  if (!input.up && !input.down) car.speed -= car.speed * 0.45 * dt;
  car.speed -= car.speed * 0.06 * dt; // rolling drag
  if (car.speed > topSpeed) car.speed = Math.max(topSpeed, car.speed - 320 * dt);
  if (car.speed < -125) car.speed = -125;

  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const speedFactor = Math.min(Math.abs(car.speed) / 150, 1);
  const turnRate = 2.9 * speedFactor * (1 - 0.35 * Math.abs(car.speed) / MAX_SPEED) * grip;
  car.drifting = Math.abs(steer) === 1 && Math.abs(car.speed) > 200 && input.up;
  const turnBoost = car.drifting ? 1.35 : 1;
  car.angle += steer * turnRate * turnBoost * dt * Math.sign(car.speed || 1);
  car.steerVis += ((steer * 0.35) - car.steerVis) * Math.min(1, dt * 8);

  if (car.drifting) {
    car.speed -= 42 * dt;
    // Visual slide: the nose points a little past the direction of travel.
    car.slide += ((steer * 0.38) - car.slide) * Math.min(1, dt * 6);
    if (fx) {
      const bx = car.x - Math.cos(car.angle) * 15;
      const by = car.y - Math.sin(car.angle) * 15;
      const px = -Math.sin(car.angle);
      const py = Math.cos(car.angle);
      fx.addSkid(bx + px * 8, by + py * 8, car.angle);
      fx.addSkid(bx - px * 8, by - py * 8, car.angle);
    }
  } else {
    car.slide += (0 - car.slide) * Math.min(1, dt * 5);
  }

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  if (clampToTrack(car, track)) {
    // Edge-triggered scrape: cut speed once on contact, then only hold the
    // car on the road — holding W into a wall must not glue the car to it.
    if (!wasScraped) car.speed *= 0.55;
    car.speed *= (1 - 0.4 * dt);
    car.scraped = true;
    if (fx) fx.addSparks(car.x, car.y, 10);
  }
  if (car.offTrack && Math.abs(car.speed) > 90 && fx && Math.random() < 0.5) {
    fx.addDust(car.x, car.y);
  }
}

// Distinct silhouettes per car so the field reads at a glance: the player is
// a sleek coupe with a spoiler, rivals are a boxy hatch, a long fin car and a
// low wedge. Numbers on the roof tell them apart too.
export function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Soft shadow.
  ctx.fillStyle = 'rgba(20, 10, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(3, 4, 20, 12, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.angle + car.slide);
  // Wheels.
  ctx.fillStyle = '#15171c';
  const wheel = (wx, wy, steer) => {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(steer || 0);
    ctx.fillRect(-6, -3.5, 12, 7);
    ctx.restore();
  };
  wheel(12, -10, car.steerVis * 0.5);
  wheel(12, 10, car.steerVis * 0.5);
  wheel(-12, -10, 0);
  wheel(-12, 10, 0);
  // Body by silhouette.
  ctx.fillStyle = car.color;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (car.shape === 'boxy') {
    ctx.moveTo(16, -9); ctx.lineTo(10, -10); ctx.lineTo(-16, -10);
    ctx.lineTo(-17, 10); ctx.lineTo(10, 10); ctx.lineTo(16, 9);
  } else if (car.shape === 'fin') {
    ctx.moveTo(20, 0); ctx.lineTo(12, -8); ctx.lineTo(-14, -8);
    ctx.lineTo(-19, 0); ctx.lineTo(-14, 8); ctx.lineTo(12, 8);
  } else if (car.shape === 'wedge') {
    ctx.moveTo(21, 0); ctx.lineTo(6, -9); ctx.lineTo(-17, -9);
    ctx.lineTo(-15, 9); ctx.lineTo(6, 9);
  } else { // sleek player coupe
    ctx.moveTo(19, 0); ctx.lineTo(13, -8); ctx.lineTo(-12, -9);
    ctx.lineTo(-18, -6); ctx.lineTo(-18, 6); ctx.lineTo(-12, 9); ctx.lineTo(13, 8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Spoiler for the sleek car, fin for the fin car.
  if (car.shape === 'sleek' || car.shape === 'fin') {
    ctx.fillStyle = '#1d2026';
    ctx.fillRect(-20, -11, 4, 22);
  }
  // Cabin + windshield.
  ctx.fillStyle = 'rgba(20, 28, 40, 0.85)';
  ctx.beginPath();
  ctx.roundRect(-4, -7, 12, 14, 4);
  ctx.fill();
  ctx.fillStyle = car.accent;
  ctx.fillRect(6, -7, 3, 14);
  // Roof number.
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 9px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -1, 0);
  // Headlights.
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(17, -7, 2, 3);
  ctx.fillRect(17, 4, 2, 3);
  ctx.restore();
  if (isPlayer) {
    // Small marker so the player's car is findable in a busy frame.
    ctx.save();
    ctx.translate(car.x, car.y - 26);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(0, 7); ctx.lineTo(-6, -3); ctx.lineTo(6, -3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
