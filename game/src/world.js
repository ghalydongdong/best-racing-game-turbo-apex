// TURBO APEX — world simulation: car physics, AI drivers, laps, positions.
// Pure logic (no DOM): the same code drives interactive play and the screenshot scenes.
import { AI_SKILL, CARS, LAPS, POINTS, TRACKS, TRACK_WIDTH } from './config.js';
import { buildLoop, loopHeading, mulberry32, nearestIndex } from './random.js';

export const STEP = 1 / 60;
export const CAR_W = 34;
export const CAR_H = 18;

const TOP_SPEED = 560;      // px/s at full throttle on asphalt
const ACCEL = 420;          // px/s^2
const BRAKE = 700;
const OFFTRACK_TOP = 250;   // px/s off the asphalt
const GRIP = 3.4;           // steering authority

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.trackIndex = 0;
    this.mode = 'quick';
    this.playerCar = 0;
    this.state = null;
    this.events = [];
  }

  setTrack(i) { this.trackIndex = i; }
  setMode(m) { this.mode = m; }
  setPlayerCar(i) { this.playerCar = i; }

  get track() { return TRACKS[this.trackIndex]; }

  reset() {
    const loop = buildLoop(this.track.points, 14);
    this.loop = loop;
    this.rng = mulberry32(this.seed + this.trackIndex * 101 + (this.mode === 'trial' ? 7 : 0));
    const startIdx = 0;
    const start = loop.pts[startIdx];
    const heading = loopHeading(loop, startIdx);
    // Grid: 2 columns, staggered rows behind the start line.
    const racers = [];
    const order = [this.playerCar, ...CARS.map((_, i) => i).filter((i) => i !== this.playerCar)];
    const count = this.mode === 'trial' ? 1 : 8;
    for (let i = 0; i < count; i += 1) {
      const car = CARS[order[i]];
      const row = Math.floor(i / 2);
      const col = i % 2;
      const back = 46 + row * 52;
      const side = (col === 0 ? -1 : 1) * (TRACK_WIDTH * 0.22);
      const px = start[0] - Math.cos(heading) * back - Math.sin(heading) * side;
      const py = start[1] - Math.sin(heading) * back + Math.cos(heading) * side;
      racers.push({
        car, isPlayer: i === 0, x: px, y: py, angle: heading,
        speed: 0, idx: nearestIndex(loop, px, py, startIdx),
        dist: 0, along: -back, lap: 1, lapStart: 0, lapTime: 0, lastLap: null, bestLap: null,
        finished: false, finishTime: null, skill: i === 0 ? 1 : AI_SKILL[i - 1],
        lane: (this.rng() - 0.5) * TRACK_WIDTH * 0.55,
        wobble: this.rng() * Math.PI * 2,
        offTrack: false, finishedPlace: null, points: 0,
      });
    }
    this.state = {
      racers, time: 0, phase: 'title', countdown: 0,
      raceOver: false, results: null, laps: this.track.laps ?? LAPS,
      lapFlash: 0, message: '',
    };
    // Decorations, fixed per seed: trees, tyre stacks, stands.
    this.deco = [];
    for (let i = 0; i < 90; i += 1) {
      const x = 120 + this.rng() * 2200;
      const y = 120 + this.rng() * 1250;
      const d = nearestIndex(loop, x, y, 0);
      const p = loop.pts[d];
      if (Math.hypot(p[0] - x, p[1] - y) < TRACK_WIDTH * 0.85) continue;
      this.deco.push({ x, y, kind: this.rng() < 0.72 ? 'tree' : this.rng() < 0.5 ? 'tyre' : 'stand', s: 0.7 + this.rng() * 0.7 });
    }
    this.events = [];
  }

  get player() { return this.state.racers[0]; }

  startRace() {
    this.state.phase = 'countdown';
    this.state.countdown = 3.2;
    this.events.push('countdown');
  }

  // Progress used for ranking: signed distance travelled along the loop.
  // Cars still behind the start line sit slightly negative, so the grid order is right.
  progress(r) {
    return r.along ?? 0;
  }

  positionOf(r) {
    let pos = 1;
    const mine = this.progress(r);
    for (const o of this.state.racers) {
      if (o !== r && this.progress(o) > mine) pos += 1;
    }
    return pos;
  }

  // One fixed step. Input: {up, down, left, right} for the player.
  step(dt, input, autopilot = false) {
    const s = this.state;
    if (!s) return;
    if (s.phase === 'countdown') {
      s.countdown -= dt;
      if (s.countdown <= 0) { s.phase = 'racing'; s.message = 'GO!'; }
      return;
    }
    if (s.phase !== 'racing') return;
    s.time += dt;
    for (const r of s.racers) {
      if (r.finished) continue;
      const ctrl = r.isPlayer ? (autopilot ? this.autoControl(r) : input) : this.aiControl(r, dt);
      this.drive(r, ctrl, dt);
      this.updateLap(r, dt);
    }
    // Simple car-car push-apart.
    for (let i = 0; i < s.racers.length; i += 1) {
      for (let j = i + 1; j < s.racers.length; j += 1) {
        const a = s.racers[i], b = s.racers[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 36) {
          const push = (36 - d) / 2;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          a.speed *= 0.985; b.speed *= 0.985;
        }
      }
    }
    // Finish: player (or everyone in trial) completes the laps.
    const done = s.racers.filter((r) => r.finished);
    if (!s.raceOver && (this.player.finished || (this.mode !== 'trial' && done.length >= s.racers.length))) {
      this.finishRace();
    }
  }

  drive(r, ctrl, dt) {
    const idx = nearestIndex(this.loop, r.x, r.y, r.idx);
    r.idx = idx;
    const p = this.loop.pts[idx];
    const off = Math.hypot(p[0] - r.x, p[1] - r.y);
    r.offTrack = off > TRACK_WIDTH / 2 + 6;
    const top = (r.offTrack ? OFFTRACK_TOP : TOP_SPEED) * r.skill;
    if (ctrl.up) r.speed += ACCEL * dt;
    if (ctrl.down) r.speed -= (r.speed > 20 ? BRAKE : ACCEL * 0.6) * dt;
    if (!ctrl.up && !ctrl.down) r.speed -= Math.sign(r.speed) * 140 * dt;
    r.speed = clamp(r.speed, -120, top);
    if (Math.abs(r.speed) < 4 && !ctrl.up && !ctrl.down) r.speed = 0;
    const steer = (ctrl.left ? -1 : 0) + (ctrl.right ? 1 : 0);
    const spd = clamp(Math.abs(r.speed) / TOP_SPEED, 0, 1);
    r.angle += steer * GRIP * spd * dt * Math.sign(r.speed || 1);
    r.x += Math.cos(r.angle) * r.speed * dt;
    r.y += Math.sin(r.angle) * r.speed * dt;
    // Distance along the loop (monotonic via nearest-index walk; wraps each lap).
    const prevIdx = r.prevIdx ?? idx;
    let dIdx = idx - prevIdx;
    const n = this.loop.pts.length;
    if (dIdx > n / 2) dIdx -= n;
    if (dIdx < -n / 2) dIdx += n;
    r.prevIdx = idx;
    r.dist = this.loop.cum[idx];
    r.along = (r.along ?? 0) + dIdx * (this.loop.total / n);
    r.lapTime = this.state.time - r.lapStart;
  }

  updateLap(r, dt) {
    const s = this.state;
    // A lap completes each time the along-track distance passes another loop length.
    const lapsDone = Math.floor((r.along ?? 0) / this.loop.total);
    if (lapsDone >= r.lap && !r.finished) {
      const lapTime = s.time - r.lapStart;
      r.lastLap = lapTime;
      if (r.bestLap === null || lapTime < r.bestLap) r.bestLap = lapTime;
      r.lapStart = s.time;
      r.lap += 1;
      if (r.isPlayer) s.lapFlash = 1.2;
      if (r.lap > s.laps) {
        r.finished = true;
        r.finishTime = s.time;
        r.finishedPlace = this.positionOf(r);
        if (r.isPlayer) this.events.push('player-finished');
      }
    }
  }

  aiControl(r, dt) {
    const n = this.loop.pts.length;
    // Short look-ahead keeps the car on the asphalt: a far target cuts corners
    // and strands the car in the infield. Off track, aim at the nearest point
    // to rejoin instead of chasing a distant one.
    const look = r.offTrack ? 3 : 8 + Math.floor(r.speed / 70);
    const target = this.loop.pts[(r.idx + look) % n];
    const heading = loopHeading(this.loop, r.idx);
    // Aim at a point offset from the centreline by the driver's lane.
    const tx = target[0] - Math.sin(heading) * r.lane;
    const ty = target[1] + Math.cos(heading) * r.lane;
    const want = Math.atan2(ty - r.y, tx - r.x);
    const diff = angDiff(want, r.angle);
    const wob = Math.sin(this.state.time * 1.7 + r.wobble) * 0.05;
    return {
      up: true,
      down: Math.abs(diff) > 1.9 && r.speed > 300,
      left: diff + wob < -0.06,
      right: diff + wob > 0.06,
    };
  }

  autoControl(r) {
    // Autopilot for screenshots / attract mode: same racing line as AI, player pace.
    const c = this.aiControl(r, 0);
    c.up = true;
    return c;
  }

  finishRace() {
    const s = this.state;
    s.raceOver = true;
    s.phase = 'results';
    const order = [...s.racers].sort((a, b) => this.progress(b) - this.progress(a));
    order.forEach((r, i) => {
      if (!r.finished) { r.finished = true; r.finishTime = s.time; }
      r.finishedPlace = i + 1;
      r.points = this.mode === 'champ' ? POINTS[i] ?? 0 : 0;
    });
    s.results = {
      order: order.map((r) => ({
        name: r.car.name, num: r.car.num, color: r.car.color,
        isPlayer: r.isPlayer, place: r.finishedPlace,
        bestLap: r.bestLap, finishTime: r.finishTime, points: r.points,
      })),
      playerPlace: this.player.finishedPlace,
      playerBest: this.player.bestLap,
      totalTime: s.time,
    };
    this.events.push('race-over');
  }
}
