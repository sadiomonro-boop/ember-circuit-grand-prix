// main.js — Ember Circuit bootstrap: builds the track and the four cars,
// runs the loop, wires input to the race states, and stages the deterministic
// ?shot= scenes the screenshots are taken from (frozen, so rivals never move
// mid-shot).

import { buildTrack, nearestSampleAbsolute } from './track.js';
import { createCar, updatePlayerCar, kmh, CAR_STATS } from './car.js';
import { updateRival } from './rivals.js';
import {
  createRace, beginCountdown, updateCountdown, checkLap, finishRace,
  TOTAL_LAPS, raceProgress,
} from './race.js';
import { createFx, addSkid, updateFx, drawWorld } from './render.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawHUD, drawTitle, drawCountdown, drawPaused, drawFinish } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const track = buildTrack();

const CAR_DEFS = [
  { name: 'YOU', color: '#ff9f1c', accent: '#ffd23f', number: 7, shape: 'sleek', pace: 1.0, laneBase: 0, lanePhase: 0, blurb: 'balanced', stats: CAR_STATS.YOU },
  { name: 'VEX', color: '#2ec4b6', accent: '#9bf6e8', number: 12, shape: 'boxy', pace: 0.97, laneBase: -14, lanePhase: 1.3, blurb: 'quick starter', stats: CAR_STATS.VEX },
  { name: 'NOVA', color: '#9b5de5', accent: '#d0a2f7', number: 23, shape: 'fin', pace: 0.95, laneBase: 14, lanePhase: 2.6, blurb: 'late braker', stats: CAR_STATS.NOVA },
  { name: 'JUNO', color: '#43aa5b', accent: '#a7e8b6', number: 44, shape: 'wedge', pace: 0.925, laneBase: 0, lanePhase: 4.1, blurb: 'steady', stats: CAR_STATS.JUNO },
];

let cars = [];
let player = null;
let selectedCar = 0; // title-screen pick; 0 is the amber coupe, the default.
let race = createRace();
let fx = createFx();
const audio = createAudio();
let frozen = false;
let time = 0;

// Pick which car the player drives. The grid order never changes; only the
// player seat moves, so the rivals, the track and the race rules are the same.
function selectCar(i) {
  selectedCar = ((i % cars.length) + cars.length) % cars.length;
  player = cars[selectedCar];
}

function resetCars() {
  cars = CAR_DEFS.map((def, i) => createCar(def, track, i));
  player = cars[selectedCar];
}

function resetRace() {
  resetCars();
  fx = createFx();
  race = createRace();
  time = 0;
}

function startRace() {
  resetRace();
  beginCountdown(race);
  audio.ensure();
  audio.beep(440, 0.14); // the "3" beep: the countdown opens on it.
}

function handleAction(action, data) {
  audio.ensure();
  if (action === 'confirm') {
    if (race.state === 'title' || race.state === 'finish') startRace();
    else if (race.state === 'paused') race.state = race.pausedFrom || 'racing';
  } else if (action === 'prevCar') {
    if (race.state === 'title') selectCar(selectedCar - 1);
  } else if (action === 'nextCar') {
    if (race.state === 'title') selectCar(selectedCar + 1);
  } else if (action === 'pause') {
    if (race.state === 'racing') { race.pausedFrom = 'racing'; race.state = 'paused'; }
    else if (race.state === 'countdown') { race.pausedFrom = 'countdown'; race.state = 'paused'; }
    else if (race.state === 'paused') race.state = race.pausedFrom || 'racing';
  } else if (action === 'mute') {
    audio.toggleMute();
  } else if (action === 'restart') {
    if (race.state !== 'title') startRace();
  } else if (action === 'click' && data) {
    const { x, y } = data;
    if (race.state === 'title') {
      // A click on a car box picks that car; anywhere else starts the race.
      for (let i = 0; i < 4; i++) {
        const bx = 640 - 210 + i * 140;
        if (x > bx - 42 && x < bx + 42 && y > 250 && y < 290) { selectCar(i); return; }
      }
      startRace();
    } else if (race.state === 'finish') startRace();
  }
}

const input = createInput(canvas, handleAction);

// Car-to-car contact: soft push-apart so the field can bump without spinning.
function collideCars(dt) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 30;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed += (avg - a.speed) * 0.12;
        b.speed += (avg - b.speed) * 0.12;
      }
    }
  }
}

function update(dt) {
  time += dt;
  if (race.state === 'countdown') {
    // One beep per light: "3" beeped in startRace, "2"/"1" here at 440 Hz,
    // and a single 880 Hz GO when the lights go out.
    updateCountdown(race, dt, (f) => audio.beep(f, 0.14));
    return;
  }
  if (race.state !== 'racing') return;
  race.time += dt;

  updatePlayerCar(player, input, track, dt, {
    addSkid: (x, y, a) => addSkid(fx, x, y, a),
    addSparks: (x, y, n) => { for (let i = 0; i < n; i++) fx.sparks.push({ x, y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, life: 0.5 }); },
    addDust: (x, y) => fx.dust.push({ x, y, r: 5, life: 0.7 }),
  }, player.stats);
  if (player.scraped) audio.beep(140, 0.08);

  for (const c of cars) {
    if (c !== player) updateRival(c, track, raceProgress(player, track.count), dt, {
      addSparks: (x, y, n) => { for (let i = 0; i < n; i++) fx.sparks.push({ x, y, vx: (Math.random() - 0.5) * 180, vy: (Math.random() - 0.5) * 180, life: 0.4 }); },
    }, time);
  }
  collideCars(dt);

  for (const c of cars) {
    const lapTime = checkLap(c, track.count, race, c === player, race.time);
    if (lapTime !== null && c === player && player.lap >= TOTAL_LAPS) {
      finishRace(race, cars, player, track.count);
      audio.beep(660, 0.2);
      setTimeout(() => audio.beep(880, 0.3), 180);
      break;
    }
    c.prevIdx = c.idx;
  }
  player.prevIdx = player.idx;
  updateFx(fx, dt);
  audio.setEngine(Math.abs(player.speed) / player.stats.topSpeed, player.drifting, true);
}

function render() {
  drawWorld(ctx, track, cars, player, fx);
  if (race.state === 'racing' || race.state === 'countdown' || race.state === 'paused') {
    drawHUD(ctx, race, cars, player, audio.muted, track.count);
  }
  if (race.state === 'title') drawTitle(ctx, cars, selectedCar);
  else if (race.state === 'countdown') drawCountdown(ctx, race);
  else if (race.state === 'paused') drawPaused(ctx);
  else if (race.state === 'finish') drawFinish(ctx, race);
}

// Deterministic staged scenes for screenshots. Each one freezes the
// simulation so the frame never changes while the shot is taken.
function applyShot(shot) {
  if (!shot) return;
  frozen = true;
  if (shot === 'start') {
    resetRace();
    race.state = 'countdown';
    race.countdownT = 1.05; // shows "2"
    race.countdownShown = 2;
  } else if (shot === 'race') {
    resetRace();
    race.state = 'racing';
    race.time = 38.6;
    race.lapStart = 19.7;
    race.bestLap = 18.4;
    race.lastLap = 18.9;
    placeCar(0, 0.55, 1, 235);
    placeCar(1, 0.60, 1, 245);
    placeCar(2, 0.52, 1, 225);
    placeCar(3, 0.47, 1, 215);
  } else if (shot === 'drift') {
    resetRace();
    race.state = 'racing';
    race.time = 33.5;
    race.lapStart = 18.9;
    race.bestLap = 17.9;
    race.lastLap = 18.9;
    // Drift staged on the top S-curve, mid-frame, not the left-edge hairpin:
    // the car sits near the centre of the frame with its skid arc trailing
    // back through the curve behind it.
    const corner = nearestSampleAbsolute(track, 700, 205);
    placeCar(0, corner / track.count, 1, 205);
    player.slide = 0.38;
    player.steerVis = 0.35;
    // Pre-seed a long skid arc through the curve behind the player.
    for (let k = 1; k <= 40; k++) {
      const s = track.samples[(corner - k * 3 + track.count * 2) % track.count];
      const px = -Math.sin(s.angle);
      const py = Math.cos(s.angle);
      addSkid(fx, s.x + px * 8, s.y + py * 8, s.angle);
      addSkid(fx, s.x - px * 8, s.y - py * 8, s.angle);
    }
    placeCar(1, (corner + 26) / track.count, 1, 185);
    placeCar(2, (corner - 55) / track.count, 1, 195);
    placeCar(3, (corner - 110) / track.count, 1, 175);
  } else if (shot === 'finish') {
    resetRace();
    race.state = 'finish';
    race.time = 56.8;
    race.bestLap = 17.9;
    race.lastLap = 18.6;
    race.results = {
      totalTime: 56.8,
      bestLap: 17.9,
      position: 1,
      order: [
        { name: 'YOU', color: '#ff9f1c', isPlayer: true, gap: 0 },
        { name: 'VEX', color: '#2ec4b6', isPlayer: false, gap: 1.4 },
        { name: 'NOVA', color: '#9b5de5', isPlayer: false, gap: 2.8 },
        { name: 'JUNO', color: '#43aa5b', isPlayer: false, gap: 4.2 },
      ],
    };
  }
}

function placeCar(carIdx, frac, lap, speed) {
  const c = cars[carIdx];
  const idx = (((Math.round(frac * track.count) % track.count) + track.count) % track.count);
  const s = track.samples[idx];
  const lane = carIdx === 0 ? 0 : (carIdx % 2 === 0 ? -16 : 16);
  c.x = s.x + -Math.sin(s.angle) * lane;
  c.y = s.y + Math.cos(s.angle) * lane;
  c.angle = s.angle;
  c.speed = speed;
  c.idx = idx;
  c.prevIdx = idx;
  c.lap = lap;
  c.gate = 3;
}

resetRace();
applyShot(new URLSearchParams(window.location.search).get('shot'));

// Read-only handle for automated play-tests (state only, no cheats).
window.__ember = {
  track: track.samples.map((s) => ({ x: Math.round(s.x), y: Math.round(s.y), angle: +s.angle.toFixed(3) })),
  trackCount: track.count,
  get selectedCar() { return selectedCar; },
  get playerName() { return player.name; },
  get playerStats() { return { ...player.stats }; },
  get state() {
    return {
      raceState: race.state,
      time: race.time,
      bestLap: race.bestLap,
      lastLap: race.lastLap,
      cars: cars.map((c) => ({
        name: c.name, x: Math.round(c.x), y: Math.round(c.y),
        angle: +c.angle.toFixed(3), speed: Math.round(c.speed),
        idx: c.idx, lap: c.lap, gate: c.gate, offTrack: c.offTrack, drifting: c.drifting,
      })),
    };
  },
};

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
  last = now;
  if (!frozen) update(dt);
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
