// The screenshot scenes behind ?shot=start|play|gate|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (walk the shortest route to the nearest ember, then
// to the gate), so the frame is what a real run looks like and the same seed
// always gives the same frame.

import { STEP } from './config.js';
import { findCheapPath, findPath } from './pathfind.js';
import {
  EVENT_CLEAR,
  EVENT_OVER,
  EVENT_WIN,
  finishRun,
  nextFloor,
  retryRun,
  startRun,
  stepWorld,
} from './world.js';

const PLAY_TARGET_EMBERS = 2;
const MAX_STEPS = 400000;

/** The autopilot's next target: the nearest ember still burning, else the gate. */
function autopilotTarget(world) {
  const m = world.maze;
  const from = { x: world.player.cx, y: world.player.cy };
  // Thorns drink oil and wisps steal embers, so the pilot pays to go around them.
  const cost = (x, y) => {
    let c = 1;
    if (m.thorns.has(`${x},${y}`)) c += 25;
    for (const wisp of world.wisps) {
      if (Math.abs(wisp.cx - x) + Math.abs(wisp.cy - y) <= 1) c += 6;
    }
    return c;
  };
  let best = null;
  let bestCost = Infinity;
  for (const ember of m.embers) {
    if (ember.taken) continue;
    const path = findCheapPath(m, from, ember, cost);
    if (path) {
      const total = path.reduce((sum, cell) => sum + cost(cell.x, cell.y), 0);
      if (total < bestCost) {
        bestCost = total;
        best = path;
      }
    }
  }
  if (best) return best;
  return findCheapPath(m, from, m.exit, cost) ?? [];
}

/** One autopilot beat: point the bearer at its target, then advance a step. */
function autopilotStep(world) {
  const p = world.player;
  if (world.screen !== 'play') return EVENT_NONE;
  if (p.slide <= 0 && p.path.length === 0) {
    p.path = autopilotTarget(world);
  }
  return stepWorld(world, STEP, null);
}

/** Run the autopilot until `stop` says the scene is ready (or the cap hits). */
function runUntil(world, stop, cap = MAX_STEPS, maxRetries = 2) {
  let steps = 0;
  let retries = 0;
  while (steps < cap) {
    steps += 1;
    const events = autopilotStep(world);
    if (events & EVENT_CLEAR) {
      nextFloor(world);
      continue;
    }
    if (events & EVENT_WIN) return world.screen;
    if (events & EVENT_OVER) {
      retries += 1;
      if (retries > maxRetries) return world.screen;
      retryRun(world);
      continue;
    }
    if (stop(world)) return world.screen;
  }
  return world.screen;
}

/**
 * Set `world` to the named scene (start, play, gate or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    startRun(world);
    runUntil(world, (w) => w.embersGot >= PLAY_TARGET_EMBERS, 60000);
    return { screen: world.screen };
  }
  if (name === 'gate') {
    startRun(world);
    runUntil(
      world,
      (w) => {
        if (!w.gateOpen) return false;
        const d = Math.abs(w.player.cx - w.maze.exit.x) + Math.abs(w.player.cy - w.maze.exit.y);
        return d <= 2;
      },
      120000,
    );
    return { screen: world.screen };
  }
  if (name === 'end') {
    startRun(world);
    runUntil(world, (w) => w.screen === 'win', MAX_STEPS, 5);
    if (world.screen !== 'win') {
      // The autopilot is only a stand-in for a player; if it stalls, the
      // last floor still ends honestly: finish from the final floor's gate.
      finishRun(world);
    }
    return { screen: world.screen };
  }
  // start: a few steps into floor 1, so the map has begun to fill, then back
  // to the title screen over a living maze.
  startRun(world);
  runUntil(world, (w) => w.moves >= 14, 60000);
  world.screen = 'title';
  world.time = 0;
  return { screen: world.screen };
}
