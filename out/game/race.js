// race.js — race state machine: title, countdown, racing, paused, finish.
// Laps are counted at the start line only after the car has passed three
// ordered gates (25%, 50%, 75% of the lap), so cutting across the infield
// can never steal a lap.

export const TOTAL_LAPS = 3;
export const COUNTDOWN_SECONDS = 3;

export function createRace() {
  return {
    state: 'title', // title | countdown | racing | paused | finish
    countdownT: 0,
    countdownShown: 3,
    time: 0,
    lapStart: 0,
    bestLap: null,
    lastLap: null,
    results: null,
    pausedFrom: null,
  };
}

export function beginCountdown(race) {
  race.state = 'countdown';
  race.countdownT = 0;
  race.countdownShown = 3;
  race.time = 0;
  race.lapStart = 0;
  race.bestLap = null;
  race.lastLap = null;
  race.results = null;
}

// Advance the countdown clock. Returns 'go' on the frame the lights go out.
export function updateCountdown(race, dt, onBeep) {
  race.countdownT += dt;
  const shown = COUNTDOWN_SECONDS - Math.floor(race.countdownT);
  if (shown !== race.countdownShown) {
    race.countdownShown = shown;
    if (onBeep) onBeep(shown > 0 ? 440 : 880);
  }
  if (race.countdownT >= COUNTDOWN_SECONDS) {
    race.state = 'racing';
    race.lapStart = 0;
    return 'go';
  }
  return null;
}

export function raceProgress(car, trackCount) {
  return car.lap * trackCount + car.idx;
}

// One car crossing the start line after passing the three gates in order
// (25%, 50%, 75% of the lap). Ordered gates mean cutting across the infield
// can never steal a lap: a shortcut skips a gate, and the lap only counts
// once every gate has been passed in order. Returns the lap time in seconds
// for the player, or null.
export function checkLap(car, trackCount, race, isPlayer, now) {
  const gates = [0.25, 0.5, 0.75];
  const next = gates[car.gate];
  if (next !== undefined && car.idx > trackCount * (next - 0.03) && car.idx < trackCount * (next + 0.03)) {
    car.gate += 1;
  }
  const wrapZone = trackCount * 0.25;
  if (car.prevIdx > trackCount - wrapZone && car.idx < wrapZone && car.gate >= 3) {
    car.gate = 0;
    car.lap += 1;
    if (isPlayer && race) {
      const lapTime = now - race.lapStart;
      race.lapStart = now;
      race.lastLap = lapTime;
      if (race.bestLap === null || lapTime < race.bestLap) race.bestLap = lapTime;
      return lapTime;
    }
  }
  return null;
}

export function standings(cars, trackCount) {
  return [...cars].sort((a, b) => raceProgress(b, trackCount) - raceProgress(a, trackCount));
}

export function playerPosition(cars, player, trackCount) {
  return standings(cars, trackCount).indexOf(player) + 1;
}

// Called when the player finishes lap 3: freezes the field into results.
// Gaps are real: each car's distance behind the leader at the finish,
// converted to seconds at the leader's average speed.
export function finishRace(race, cars, player, trackCount) {
  race.state = 'finish';
  const order = standings(cars, trackCount);
  const leaderProgress = raceProgress(order[0], trackCount);
  const leaderSpeed = race.time > 0 ? leaderProgress / race.time : 200;
  race.results = {
    totalTime: race.time,
    bestLap: race.bestLap,
    position: order.indexOf(player) + 1,
    order: order.map((c) => ({
      name: c.name,
      color: c.color,
      isPlayer: c === player,
      gap: (leaderProgress - raceProgress(c, trackCount)) / leaderSpeed,
    })),
  };
}

export function formatTime(t) {
  if (t === null || t === undefined) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}
