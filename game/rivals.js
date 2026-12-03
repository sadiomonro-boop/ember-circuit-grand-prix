// rivals.js — AI rivals that follow the racing line, brake for corners and
// stay close through gentle rubber-banding, so the field stays a race for
// all three laps instead of spreading out after the first corner.

import { TRACK_HALF_WIDTH, trackDistance } from './track.js';
import { MAX_SPEED, clampToTrack, normAngle } from './car.js';

// Each rival gets a lane offset that wanders slowly, so the three cars do not
// sit on top of each other on the straights.
export function updateRival(car, track, playerProgress, dt, fx, time) {
  const wasScraped = car.scraped;
  car.scraped = false;
  const d = trackDistance(track, car.x, car.y, car.idx);
  car.idx = d.index;
  car.offTrack = d.dist > TRACK_HALF_WIDTH + 2;

  // Look ahead along the centerline; the faster the car, the further it aims.
  const look = Math.round(14 + Math.abs(car.speed) * 0.055);
  const targetIdx = (car.idx + look) % track.count;
  const s = track.samples[targetIdx];
  const lane = Math.sin(time * 0.35 + car.lanePhase) * 16 + car.laneBase;
  const tx = s.x + -Math.sin(s.angle) * lane;
  const ty = s.y + Math.cos(s.angle) * lane;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  const diff = normAngle(desired - car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Target speed from the corner ahead: sharp bends mean braking early.
  const ahead = track.samples[(car.idx + 26) % track.count];
  const bend = Math.abs(normAngle(ahead.angle - s.angle)) + track.samples[targetIdx].curv;
  let target = bend > 1.0 ? 115 : bend > 0.55 ? 180 : bend > 0.25 ? 250 : 315;
  target *= car.pace;

  // Rubber-banding: a rival far behind the player gets a little faster, a
  // rival far ahead gets a little slower. The gap is in track samples
  // (600 a lap, a ~50 s race), so 150 samples is about a quarter of a lap:
  // close enough to trigger every race, capped so it never looks rigged.
  const gap = playerProgress - (car.lap * track.count + car.idx);
  if (gap > 150) target *= 1.10;
  else if (gap < -150) target *= 0.90;

  if (car.offTrack) target = Math.min(target, 90);

  if (car.speed < target) car.speed += 210 * dt;
  else car.speed -= 480 * dt;
  if (car.speed > MAX_SPEED) car.speed = MAX_SPEED;

  const speedFactor = Math.min(Math.abs(car.speed) / 150, 1);
  const turnRate = 2.7 * speedFactor * (1 - 0.30 * Math.abs(car.speed) / MAX_SPEED);
  car.angle += steer * turnRate * dt;
  car.steerVis = steer * 0.3;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  if (clampToTrack(car, track)) {
    if (!wasScraped) car.speed *= 0.6;
    car.scraped = true;
    if (fx) fx.addSparks(car.x, car.y, 6);
  }
}
