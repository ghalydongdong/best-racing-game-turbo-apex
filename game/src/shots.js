// Deterministic screenshot scenes for TURBO APEX.
// Each scene plays the real rules forward from a fresh world with an autopilot
// driving the player, so the frame is what a real race looks like and the same
// seed always gives the same frame.
import { STEP } from './world.js';
import { SCREEN_PLAY, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

// Autopilot drives the player at race pace; `pace` scales its top speed.
function autopilotRace(world, seconds, pace = 1) {
  world.state.phase = 'racing';
  world.state.countdown = 0;
  const player = world.player;
  const savedSkill = player.skill;
  player.skill = pace;
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    world.step(SAMPLE, { up: false, down: false, left: false, right: false }, true);
    if (world.state.raceOver) break;
  }
  player.skill = savedSkill;
}

/**
 * Stage the named scene and return the screen to draw.
 * start: title over the live grid. play: lap 2 mid-pack. battle: final lap,
 * player P2 on the leader's tail. finish: results table after a full race.
 */
export function stageShot(name, world, secsOverride) {
  world.reset();
  if (name === 'play') {
    world.startRace();
    autopilotRace(world, secsOverride ?? 20, 0.99);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'battle') {
    world.startRace();
    autopilotRace(world, secsOverride ?? 26, 0.985);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'finish') {
    world.startRace();
    autopilotRace(world, 400, 0.94);
    return { screen: world.state.raceOver ? SCREEN_RESULTS : SCREEN_PLAY };
  }
  // start (default): title screen, cars gridded, world stepped a little.
  for (let i = 0; i < 90; i += 1) world.step(SAMPLE, {}, true);
  return { screen: SCREEN_TITLE };
}
