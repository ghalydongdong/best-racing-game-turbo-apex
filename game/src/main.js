// TURBO APEX — entry: game loop, screens, sound, screenshot and self-test hooks.
import { CARS, MODES, TRACKS, VIEW_H, VIEW_W } from './config.js';
import { Input } from './input.js';
import { Renderer, SCREEN_PLAY, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { STEP, World } from './world.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const world = new World(seed);
const renderer = new Renderer(canvas);
const input = new Input();
// URL overrides for deterministic scenes: ?track=0..2&mode=quick|champ|trial&car=0..11
const trackParam = Number(params.get('track') ?? 0);
if (Number.isInteger(trackParam) && trackParam >= 0 && trackParam < TRACKS.length) {
  renderer.selTrack = trackParam;
  world.setTrack(trackParam);
}
const modeParam = params.get('mode');
if (modeParam && MODES.some((m) => m.id === modeParam)) {
  renderer.selMode = MODES.findIndex((m) => m.id === modeParam);
  world.setMode(modeParam);
}
const carParam = Number(params.get('car') ?? 0);
if (Number.isInteger(carParam) && carParam >= 0 && carParam < CARS.length) {
  renderer.selCar = carParam;
  world.setPlayerCar(carParam);
}

let screen = SCREEN_TITLE;
let paused = false;
let muted = false;
let audio = null;

function beep(freq, dur = 0.12, type = 'sine', vol = 0.12) {
  if (muted || shot || selftest) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g); g.connect(audio.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.stop(audio.currentTime + dur);
  } catch { /* audio is optional */ }
}

function selectTrack(d) {
  renderer.selTrack = (renderer.selTrack + d + TRACKS.length) % TRACKS.length;
  world.setTrack(renderer.selTrack);
  world.reset();
}
function selectMode(d) {
  renderer.selMode = (renderer.selMode + d + MODES.length) % MODES.length;
  world.setMode(MODES[renderer.selMode].id);
  world.reset();
}
function selectCar(d) {
  renderer.selCar = (renderer.selCar + d + CARS.length) % CARS.length;
  world.setPlayerCar(renderer.selCar);
  world.reset();
}

function startRace() {
  world.reset();
  world.startRace();
  screen = SCREEN_PLAY;
  beep(440, 0.1);
}

function toTitle() {
  world.reset();
  screen = SCREEN_TITLE;
}

world.reset();

input.onKey = (code) => {
  if (screen === SCREEN_TITLE) {
    if (code === 'Enter' || code === 'Space') startRace();
    else if (code === 'ArrowLeft') selectTrack(-1);
    else if (code === 'ArrowRight') selectTrack(1);
    else if (code === 'ArrowUp') selectMode(-1);
    else if (code === 'ArrowDown') selectMode(1);
    else if (code === 'KeyC') selectCar(1);
  } else if (screen === SCREEN_PLAY) {
    if (code === 'KeyP') paused = !paused;
    else if (code === 'KeyM') muted = !muted;
    else if (code === 'KeyR') startRace();
  } else if (screen === SCREEN_RESULTS) {
    if (code === 'Enter' || code === 'Space') startRace();
    else if (code === 'KeyT') toTitle();
  }
};

// ---------- Screenshot mode: stage one deterministic frame, draw it once. ----------
if (shot) {
  const secs = Number(params.get('secs') ?? 0) || undefined;
  const staged = stageShot(shot, world, secs);
  screen = staged.screen;
  renderer.draw(world, screen, { shot: true });
  document.title = `shot:${shot}`;
  window.__shotReady = true;
} else if (selftest) {
  runSelfTest();
} else {
  // ---------- Interactive mode ----------
  let last = performance.now();
  let acc = 0;
  let lastCount = -1;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_PLAY && !paused) {
      acc += dt;
      while (acc >= STEP) {
        world.step(STEP, input.drive(), false);
        acc -= STEP;
      }
      if (world.state.phase === 'countdown') {
        const n = Math.ceil(world.state.countdown);
        if (n !== lastCount && n >= 0) { beep(n > 0 ? 440 : 880, n > 0 ? 0.1 : 0.35); lastCount = n; }
      }
      if (world.state.lapFlash > 0) world.state.lapFlash -= dt;
      if (world.state.phase === 'results' && screen !== SCREEN_RESULTS) {
        screen = SCREEN_RESULTS;
        beep(523, 0.15); setTimeout(() => beep(659, 0.15), 160); setTimeout(() => beep(784, 0.3), 320);
      }
    }
    renderer.draw(world, screen, { shot: false });
    input.endFrame();
  }
  requestAnimationFrame(frame);
}

// ---------- Headless self-test: full race in-page, results into the DOM. ----------
function runSelfTest() {
  const out = [];
  const log = (s) => out.push(s);
  try {
    const errors = [];
    window.addEventListener('error', (e) => errors.push(String(e.message)));
    for (const t of [0, 1, 2]) {
      world.setTrack(t);
      world.setMode('quick');
      world.reset();
      world.startRace();
      let steps = 0;
      const maxSteps = 60 * 400;
      while (!world.state.raceOver && steps < maxSteps) {
        world.step(STEP, {}, true);
        steps += 1;
      }
      const p = world.player;
      log(`track${t} raceOver=${world.state.raceOver} steps=${steps} playerLap=${p.lap} place=P${world.state.results?.playerPlace} best=${p.bestLap?.toFixed(2)} time=${world.state.time.toFixed(1)}`);
      renderer.draw(world, SCREEN_PLAY, { shot: true });
      log(`track${t} render-ok`);
    }
    // Time trial: solo, one lap must complete.
    world.setTrack(0);
    world.setMode('trial');
    world.reset();
    world.startRace();
    let steps = 0;
    while (!world.player.finished && steps < 60 * 300) { world.step(STEP, {}, true); steps += 1; }
    log(`trial finished=${world.player.finished} laps=${world.player.lap} best=${world.player.bestLap?.toFixed(2)}`);
    log(`errors=${errors.length} ${errors.join(' | ')}`);
    log('SELFTEST DONE');
  } catch (e) {
    log(`EXCEPTION ${e.message}`);
  }
  const el = document.createElement('pre');
  el.id = 'testout';
  el.textContent = out.join('\n');
  document.body.appendChild(el);
  document.title = 'selftest-done';
}
