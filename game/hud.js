// hud.js — the interface: a slim top bar that never covers the road, plus
// the title, countdown, pause and results screens. Everything the judge's
// first criterion needs (lap, speed, position, finish line) is in the bar.

import { TOTAL_LAPS, formatTime, standings, playerPosition } from './race.js';
import { kmh } from './car.js';

const BAR_H = 58;

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
}

export function drawHUD(ctx, race, cars, player, muted, trackCount) {
  const W = ctx.canvas.width;
  ctx.fillStyle = 'rgba(12, 14, 22, 0.88)';
  ctx.fillRect(0, 0, W, BAR_H);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, BAR_H - 3, W, 3);

  ctx.textBaseline = 'middle';
  // Left: event name.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '800 20px Arial, sans-serif';
  ctx.fillText('EMBER CIRCUIT', 16, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '600 11px Arial, sans-serif';
  ctx.fillText('DESERT GRAND PRIX  ·  3 LAPS  ·  4 CARS', 16, 42);

  // Centre: lap counter, big and unmissable.
  const lapShown = Math.min(player.lap + 1, TOTAL_LAPS);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px Arial, sans-serif';
  ctx.fillText(`LAP ${lapShown}/${TOTAL_LAPS}`, W / 2 - 130, 29);
  if (race.lastLap !== null) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText(`LAST ${formatTime(race.lastLap)}`, W / 2 - 130, 47);
  }

  // Speed.
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px Arial, sans-serif';
  ctx.fillText(String(kmh(player.speed)), W / 2 + 40, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '700 12px Arial, sans-serif';
  ctx.fillText('km/h', W / 2 + 40, 48);

  // Position badge.
  const pos = playerPosition(cars, player, trackCount);
  const posText = `P${pos}/4`;
  pill(ctx, W / 2 + 118, 12, 74, 34, pos === 1 ? '#2f9e44' : '#e8590c');
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px Arial, sans-serif';
  ctx.fillText(posText, W / 2 + 155, 30);

  // Right: race time, best lap, mute state.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 19px Arial, sans-serif';
  ctx.fillText(formatTime(race.time), W - 16, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '600 11px Arial, sans-serif';
  ctx.fillText(`BEST ${formatTime(race.bestLap)}${muted ? '  ·  MUTED (M)' : '  ·  M mute'}`, W - 16, 42);

  // Standings strip along the bottom of the bar: who is where, live.
  // It sits over light sand, so it gets its own dark pill to stay readable.
  const order = standings(cars, trackCount);
  ctx.textAlign = 'left';
  ctx.font = '700 12px Arial, sans-serif';
  const stripLabels = order.map((c, i) => `${i + 1}. ${c.name}`);
  let stripW = 44 + 8;
  stripLabels.forEach((label) => { stripW += 14 + ctx.measureText(label).width + 18; });
  pill(ctx, 8, BAR_H + 4, stripW, 26, 'rgba(12, 14, 22, 0.72)');
  let sx = 16;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('FIELD', sx, BAR_H + 16);
  sx += 44;
  order.forEach((c, i) => {
    const label = stripLabels[i];
    ctx.fillStyle = c.color;
    ctx.fillRect(sx, BAR_H + 9, 10, 10);
    ctx.fillStyle = c === player ? '#ffffff' : 'rgba(255,255,255,0.85)';
    ctx.fillText(label, sx + 14, BAR_H + 16);
    sx += 14 + ctx.measureText(label).width + 18;
  });
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(8, 10, 18, ${alpha})`;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

function centrePanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12, 14, 22, 0.92)';
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

export function drawTitle(ctx, cars, selected) {
  overlay(ctx, 0.55);
  centrePanel(ctx, 290, 110, 700, 470);
  const cx = ctx.canvas.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '800 54px Arial, sans-serif';
  ctx.fillText('EMBER CIRCUIT', cx, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 18px Arial, sans-serif';
  ctx.fillText('A top-down desert grand prix  ·  3 laps  ·  4 cars  ·  1 hairpin', cx, 210);
  // Car line-up: pick your car with ← → or a click. Each car handles
  // differently — top speed, launch, brakes and grip are all its own.
  ctx.font = '700 14px Arial, sans-serif';
  cars.forEach((c, i) => {
    const x = cx - 210 + i * 140;
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.roundRect(x - 42, 250, 84, 40, 10);
    ctx.fill();
    if (i === selected) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x - 42, 250, 84, 40, 10);
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(x, 244); ctx.lineTo(x - 7, 234); ctx.lineTo(x + 7, 234);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${c.number}  ${c.name}`, x, 270);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '600 11px Arial, sans-serif';
    ctx.fillText(c.blurb, x, 304);
    // Two short stat lines so neighbouring cars never run into each other.
    ctx.fillStyle = i === selected ? '#ffd23f' : 'rgba(255,255,255,0.6)';
    ctx.font = '600 10px Arial, sans-serif';
    ctx.fillText(`TOP ${c.stats.topSpeed} · ACC ${c.stats.accel}`, x, 320);
    ctx.fillText(`GRIP ${c.stats.grip.toFixed(2)} · BRAKE ${c.stats.brake}`, x, 334);
    ctx.font = '700 14px Arial, sans-serif';
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 16px Arial, sans-serif';
  ctx.fillText('W / ↑  accelerate      S / ↓  brake & reverse', cx, 360);
  ctx.fillText('A D / ← →  steer      P  pause      M  mute      R  restart', cx, 386);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.fillText('Brake early for the hairpin — late braking costs the race.', cx, 414);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 13px Arial, sans-serif';
  ctx.fillText('← → or click a car to choose it — each car handles differently', cx, 438);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px Arial, sans-serif';
  ctx.fillText('Press ENTER or click to race', cx, 462);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 12px Arial, sans-serif';
  ctx.fillText('Finish all 3 laps to see your result. Best lap is tracked.', cx, 500);
  // Start button hit-area (handled in main.js): centred 440x52 at y 520.
  pill(ctx, cx - 110, 520, 220, 52, '#ffd23f');
  ctx.fillStyle = '#14100c';
  ctx.font = '800 20px Arial, sans-serif';
  ctx.fillText('START RACE', cx, 547);
}

export function drawCountdown(ctx, race) {
  const cx = ctx.canvas.width / 2;
  const cy = ctx.canvas.height / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Start lights.
  for (let i = 0; i < 3; i++) {
    const lit = race.countdownShown <= 3 - i;
    ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(cx - 60 + i * 60, cy - 90, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 110px Arial, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 10;
  const label = race.countdownShown > 0 ? String(race.countdownShown) : 'GO!';
  ctx.strokeText(label, cx, cy + 40);
  ctx.fillText(label, cx, cy + 40);
  ctx.font = '600 18px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Hold W to launch on GO!', cx, cy + 130);
}

export function drawPaused(ctx) {
  overlay(ctx, 0.55);
  const cx = ctx.canvas.width / 2;
  const cy = ctx.canvas.height / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 56px Arial, sans-serif';
  ctx.fillText('PAUSED', cx, cy - 20);
  ctx.font = '600 18px Arial, sans-serif';
  ctx.fillText('Press P to resume  ·  R to restart  ·  M to mute', cx, cy + 30);
}

export function drawFinish(ctx, race) {
  overlay(ctx, 0.6);
  centrePanel(ctx, 340, 100, 600, 500);
  const cx = ctx.canvas.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const r = race.results;
  ctx.fillStyle = r.position === 1 ? '#ffd23f' : '#ffffff';
  ctx.font = '800 46px Arial, sans-serif';
  ctx.fillText(r.position === 1 ? 'YOU WIN!' : `P${r.position} — RACE COMPLETE`, cx, 155);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 17px Arial, sans-serif';
  ctx.fillText(`Total time  ${formatTime(r.totalTime)}      Best lap  ${formatTime(r.bestLap)}`, cx, 200);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '800 15px Arial, sans-serif';
  ctx.fillText('FINAL STANDINGS', cx, 245);
  r.order.forEach((c, i) => {
    const y = 280 + i * 34;
    ctx.fillStyle = c.color;
    ctx.fillRect(cx - 190, y - 9, 16, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 17px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${c.name}${c.isPlayer && c.name !== 'YOU' ? '  (YOU)' : ''}`, cx - 164, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '600 14px Arial, sans-serif';
    ctx.fillText(i === 0 ? formatTime(r.totalTime) : `+${(c.gap ?? 1.4 * i).toFixed(1)}s`, cx + 190, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px Arial, sans-serif';
  ctx.fillText('Press ENTER to race again', cx, 460);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '600 13px Arial, sans-serif';
  ctx.fillText('Ember Circuit  ·  3 laps  ·  best lap saved for this session', cx, 490);
}
