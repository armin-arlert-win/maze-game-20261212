// The run's state and rules, with no drawing and no browser in it: the
// lantern-bearer, the oil that feeds the light, the embers that unseal the
// gate, the wisps that hunt the corridors, and the clock. step() advances
// one fixed step and returns what happened as bit flags, so the caller can
// react (sound, shake, overlay) without the world knowing about screens.

import { BEST_KEY, LEVELS, MOVE_SECONDS, OIL, WISP } from './config.js';
import { cellIndex, generateMaze, openNeighbours } from './maze.js';
import { findPath } from './pathfind.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

export const EVENT_NONE = 0;
export const EVENT_STEP = 1;
export const EVENT_EMBER = 2;
export const EVENT_THORN = 4;
export const EVENT_WISP = 8;
export const EVENT_GATE_OPEN = 16;
export const EVENT_CLEAR = 32;
export const EVENT_WIN = 64;
export const EVENT_OVER = 128;
export const EVENT_FLARE = 256;
export const EVENT_DASH = 512;
export const EVENT_START = 1024;

function loadBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return null;
    const best = JSON.parse(raw);
    return typeof best.seconds === 'number' ? best : null;
  } catch {
    return null;
  }
}

function saveBest(best) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // A browser that refuses storage still plays the game.
  }
}

/** A fresh run: floor 1, full oil, the clock at zero. */
export function createWorld(seed = 7) {
  const world = {
    seed,
    levelIndex: 0,
    screen: SCREEN_TITLE,
    maze: null,
    cell: 40,
    player: null,
    wisps: [],
    oil: 100,
    oilEmptyAt: -1,
    embersGot: 0,
    embersTotal: 0,
    gateOpen: false,
    time: 0,
    levelTime: 0,
    moves: 0,
    totalMoves: 0,
    visited: null,
    visitedCount: 0,
    flareUntil: -1,
    flareReadyAt: 0,
    dashReadyAt: 0,
    invulnerableUntil: -1,
    shake: 0,
    flash: 0,
    best: loadBest(),
    runStats: null,
  };
  loadLevel(world, 0);
  return world;
}

/** Build floor `levelIndex` and put the bearer at its entrance. */
export function loadLevel(world, levelIndex) {
  const level = LEVELS[levelIndex];
  const seed = world.seed + levelIndex * 101;
  world.levelIndex = levelIndex;
  world.maze = generateMaze(level.cols, level.rows, level.embers, level.wisps, level.thorns, seed);
  world.cell = Math.min(
    872 / level.cols,
    632 / level.rows,
  );
  const m = world.maze;
  world.player = {
    cx: m.start.x,
    cy: m.start.y,
    px: m.start.x,
    py: m.start.y,
    fromX: m.start.x,
    fromY: m.start.y,
    toX: m.start.x,
    toY: m.start.y,
    slide: 0,
    queue: [],
    path: [],
    facing: 1,
  };
  world.wisps = m.wispSpawns.map((s, i) => ({
    cx: s.x,
    cy: s.y,
    px: s.x,
    py: s.y,
    fromX: s.x,
    fromY: s.y,
    toX: s.x,
    toY: s.y,
    slide: 0,
    wait: 0.4 + i * 0.3,
    seed: seed + i * 17,
    step: 0,
  }));
  world.oil = level.oil;
  world.oilEmptyAt = -1;
  world.embersGot = 0;
  world.embersTotal = level.embers;
  world.gateOpen = false;
  world.levelTime = 0;
  world.visited = new Uint8Array(m.cols * m.rows);
  world.visitedCount = 0;
  world.flareUntil = -1;
  world.flareReadyAt = 0;
  world.dashReadyAt = 0;
  world.invulnerableUntil = -1;
  markVisited(world, m.start.x, m.start.y);
}

/** Ink a cell onto the map that fills as you go. */
export function markVisited(world, x, y) {
  const i = cellIndex(world.maze, x, y);
  if (!world.visited[i]) {
    world.visited[i] = 1;
    world.visitedCount += 1;
  }
}

/** Lantern light in pixels: bright on full oil, a pinhole as it runs dry. */
export function lightRadius(world) {
  if (world.flareUntil > world.time) return 1200;
  return 200 + world.oil * 2.0;
}

/** The walkable route length from the bearer to the gate, in cells. */
export function routeToGate(world) {
  const path = findPath(world.maze, { x: world.player.cx, y: world.player.cy }, world.maze.exit);
  return path ? path.length : 0;
}

function dirOf(fromX, fromY, toX, toY) {
  if (toX > fromX) return { dx: 1, dy: 0 };
  if (toX < fromX) return { dx: -1, dy: 0 };
  if (toY > fromY) return { dx: 0, dy: 1 };
  return { dx: 0, dy: -1 };
}

/** Begin sliding the bearer one cell toward (tx, ty), if the wall allows. */
export function tryStep(world, tx, ty) {
  const p = world.player;
  if (p.slide > 0) return false;
  const d = dirOf(p.cx, p.cy, tx, ty);
  const m = world.maze;
  const wallBit = d.dx === 1 ? 2 : d.dx === -1 ? 8 : d.dy === 1 ? 4 : 1;
  if ((m.walls[cellIndex(m, p.cx, p.cy)] & wallBit) !== 0) return false;
  p.fromX = p.cx;
  p.fromY = p.cy;
  p.toX = tx;
  p.toY = ty;
  p.slide = MOVE_SECONDS;
  p.facing = d.dx !== 0 ? d.dx : p.facing;
  return true;
}

/** Queue a click-to-move route; a key press clears it. */
export function walkPath(world, path) {
  if (!path || path.length === 0) return;
  world.player.path = path.slice();
  world.player.queue = [];
}

/** Dash two cells in a straight line when both are open; costs oil. */
export function dash(world, dx, dy) {
  const p = world.player;
  if (world.screen !== SCREEN_PLAY || p.slide > 0) return EVENT_NONE;
  if (world.time < world.dashReadyAt || world.oil <= OIL.dashCost) return EVENT_NONE;
  const m = world.maze;
  const mid = { x: p.cx + dx, y: p.cy + dy };
  const far = { x: p.cx + dx * 2, y: p.cy + dy * 2 };
  if (far.x < 0 || far.y < 0 || far.x >= m.cols || far.y >= m.rows) return EVENT_NONE;
  const first = findPath(m, { x: p.cx, y: p.cy }, mid);
  const second = findPath(m, mid, far);
  if (!first || first.length !== 1 || !second || second.length !== 1) return EVENT_NONE;
  world.oil -= OIL.dashCost;
  world.dashReadyAt = world.time + 1.2;
  p.fromX = p.cx;
  p.fromY = p.cy;
  p.toX = far.x;
  p.toY = far.y;
  p.slide = MOVE_SECONDS * 1.4;
  p.facing = dx !== 0 ? dx : p.facing;
  world.moves += 1;
  world.totalMoves += 1;
  markVisited(world, far.x, far.y);
  return EVENT_DASH;
}

/** A flare lights the whole maze briefly; costs oil, then needs a rest. */
export function castFlare(world) {
  if (world.screen !== SCREEN_PLAY) return EVENT_NONE;
  if (world.time < world.flareReadyAt || world.oil <= OIL.flareCost) return EVENT_NONE;
  world.oil -= OIL.flareCost;
  world.flareUntil = world.time + OIL.flareSeconds;
  world.flareReadyAt = world.time + OIL.flareCooldown;
  return EVENT_FLARE;
}

/** Start the run from the title screen. */
export function startRun(world) {
  if (world.screen !== SCREEN_TITLE) return EVENT_NONE;
  world.screen = SCREEN_PLAY;
  world.time = 0;
  world.totalMoves = 0;
  world.runStats = null;
  return EVENT_START;
}

/** Step to the next floor after a clear, or win after the last one. */
export function nextFloor(world) {
  if (world.screen !== SCREEN_CLEAR) return EVENT_NONE;
  if (world.levelIndex + 1 >= LEVELS.length) {
    return finishRun(world);
  }
  loadLevel(world, world.levelIndex + 1);
  world.screen = SCREEN_PLAY;
  return EVENT_START;
}

/** Close the run, record the best time, and show the win screen. */
export function finishRun(world) {
  world.screen = SCREEN_WIN;
  world.runStats = {
    seconds: world.time,
    moves: world.totalMoves,
    floors: LEVELS.length,
    oilLeft: Math.max(0, Math.round(world.oil)),
  };
  if (!world.best || world.time < world.best.seconds) {
    world.best = { seconds: world.time, moves: world.totalMoves };
    saveBest(world.best);
  }
  return EVENT_WIN;
}

/** The dark takes the bearer when the oil has been empty too long. */
export function runOutOfOil(world) {
  world.screen = SCREEN_OVER;
  return EVENT_OVER;
}

/** Back to floor 1 after the dark takes you; the clock starts over. */
export function retryRun(world) {
  world.time = 0;
  world.totalMoves = 0;
  world.runStats = null;
  loadLevel(world, 0);
  world.screen = SCREEN_PLAY;
  return EVENT_START;
}

/** Gather an ember on the bearer's own cell, if one burns there. */
function collectEmberAt(world) {
  const p = world.player;
  const m = world.maze;
  let events = EVENT_NONE;
  for (const ember of m.embers) {
    if (!ember.taken && ember.x === p.cx && ember.y === p.cy) {
      ember.taken = true;
      world.embersGot += 1;
      // An ember feeds the lantern: the light grows a little with each one.
      world.oil = Math.min(100, world.oil + OIL.emberOil);
      events |= EVENT_EMBER;
      if (world.embersGot >= world.embersTotal) {
        world.gateOpen = true;
        events |= EVENT_GATE_OPEN;
      }
    }
  }
  return events;
}

function arriveAtCell(world) {
  const p = world.player;
  const m = world.maze;
  p.cx = p.toX;
  p.cy = p.toY;
  p.px = p.cx;
  p.py = p.cy;
  world.moves += 1;
  world.totalMoves += 1;
  markVisited(world, p.cx, p.cy);
  let events = EVENT_STEP;

  events |= collectEmberAt(world);

  if (m.thorns.has(`${p.cx},${p.cy}`)) {
    world.oil = Math.max(0, world.oil - OIL.thornCost);
    world.shake = 0.35;
    events |= EVENT_THORN;
  }

  if (p.cx === m.exit.x && p.cy === m.exit.y && world.gateOpen) {
    if (world.levelIndex + 1 >= LEVELS.length) {
      events |= finishRun(world);
    } else {
      world.screen = SCREEN_CLEAR;
      events |= EVENT_CLEAR;
    }
  }
  return events;
}

function stepWisp(world, wisp, dt) {
  const m = world.maze;
  if (wisp.slide > 0) {
    wisp.slide -= dt;
    const t = Math.max(0, 1 - wisp.slide / (MOVE_SECONDS * 2.2));
    wisp.px = wisp.fromX + (wisp.toX - wisp.fromX) * t;
    wisp.py = wisp.fromY + (wisp.toY - wisp.fromY) * t;
    if (wisp.slide <= 0) {
      wisp.cx = wisp.toX;
      wisp.cy = wisp.toY;
      wisp.px = wisp.cx;
      wisp.py = wisp.cy;
    }
    return;
  }
  wisp.wait -= dt;
  if (wisp.wait > 0) return;
  wisp.wait = WISP.stepSeconds;
  wisp.step += 1;
  // Drift toward the bearer when close, wander when far: a hunter, not a guard.
  const dx = world.player.cx - wisp.cx;
  const dy = world.player.cy - wisp.cy;
  const near = Math.abs(dx) + Math.abs(dy) <= WISP.huntRadius;
  const options = openNeighbours(m, wisp.cx, wisp.cy);
  if (options.length === 0) return;
  let choice = options[(wisp.step * 7 + wisp.seed) % options.length];
  if (near) {
    let bestScore = -Infinity;
    for (const [nx, ny] of options) {
      const score = -(Math.abs(world.player.cx - nx) + Math.abs(world.player.cy - ny));
      if (score > bestScore) {
        bestScore = score;
        choice = [nx, ny];
      }
    }
  }
  wisp.fromX = wisp.cx;
  wisp.fromY = wisp.cy;
  wisp.toX = choice[0];
  wisp.toY = choice[1];
  wisp.slide = MOVE_SECONDS * 2.2;
}

function touchWisp(world) {
  if (world.time < world.invulnerableUntil) return EVENT_NONE;
  world.invulnerableUntil = world.time + WISP.touchCooldown;
  world.time += OIL.wispPenaltySeconds;
  world.shake = 0.5;
  world.flash = 0.4;
  if (world.embersGot > 0) {
    // The wisp steals the nearest ember back into the dark.
    const m = world.maze;
    let nearest = null;
    let nearestD = Infinity;
    for (const ember of m.embers) {
      if (!ember.taken) continue;
      const d = Math.abs(ember.x - world.player.cx) + Math.abs(ember.y - world.player.cy);
      if (d < nearestD) {
        nearestD = d;
        nearest = ember;
      }
    }
    if (nearest) {
      nearest.taken = false;
      world.embersGot -= 1;
      world.gateOpen = false;
    }
  }
  // Scatter each wisp far from the bearer — to the maze entrance — so the
  // touch cannot repeat at once and the wisp cannot camp the stolen ember.
  const m = world.maze;
  for (const wisp of world.wisps) {
    wisp.cx = m.start.x;
    wisp.cy = m.start.y;
    wisp.px = m.start.x;
    wisp.py = m.start.y;
    wisp.fromX = m.start.x;
    wisp.fromY = m.start.y;
    wisp.toX = m.start.x;
    wisp.toY = m.start.y;
    wisp.slide = 0;
    wisp.wait = 0.8;
  }
  return EVENT_WISP;
}

/**
 * Advance the world one fixed step. `held` is the set of directions the
 * player is holding this step ({up, down, left, right} booleans).
 */
export function stepWorld(world, dt, held) {
  if (world.screen !== SCREEN_PLAY) return EVENT_NONE;
  let events = EVENT_NONE;
  world.time += dt;
  world.levelTime += dt;
  world.oil = Math.max(0, world.oil - OIL.drainPerSecond * dt);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt);

  if (world.oil <= 0) {
    if (world.oilEmptyAt < 0) world.oilEmptyAt = world.time;
    if (world.time - world.oilEmptyAt >= OIL.emptyGraceSeconds) {
      return runOutOfOil(world);
    }
  } else {
    world.oilEmptyAt = -1;
  }

  const p = world.player;
  if (p.slide > 0) {
    p.slide -= dt;
    const t = Math.max(0, 1 - p.slide / MOVE_SECONDS);
    p.px = p.fromX + (p.toX - p.fromX) * t;
    p.py = p.fromY + (p.toY - p.fromY) * t;
    if (p.slide <= 0) {
      p.px = p.toX;
      p.py = p.toY;
      events |= arriveAtCell(world);
      if (world.screen !== SCREEN_PLAY) return events;
    }
  } else if (p.path.length > 0) {
    const next = p.path.shift();
    if (!tryStep(world, next.x, next.y)) p.path = [];
  } else if (held) {
    const dx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    const dy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    if (dx !== 0 || dy !== 0) {
      p.path = [];
      p.queue = [];
      if (dx !== 0) tryStep(world, p.cx + dx, p.cy);
      else tryStep(world, p.cx, p.cy + dy);
    }
  }

  for (const wisp of world.wisps) stepWisp(world, wisp, dt);

  // A wisp's touch costs time and an ember; the bearer is briefly safe after.
  for (const wisp of world.wisps) {
    if (wisp.cx === p.cx && wisp.cy === p.cy) {
      events |= touchWisp(world);
      break;
    }
  }
  // A stolen ember can land back under the bearer's feet; standing on it
  // gathers it again, so the run never stalls on its own cell.
  if (world.screen === SCREEN_PLAY) events |= collectEmberAt(world);
  return events;
}

/** How much of the floor the map has inked in, as a 0..1 share. */
export function mapCoverage(world) {
  const m = world.maze;
  return world.visitedCount / (m.cols * m.rows);
}

/** "mm:ss" for a time in seconds. */
export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(total / 60);
  const ss = total % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
