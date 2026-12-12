// Keyboard and mouse: arrows/WASD to walk, Shift+direction to dash, F or
// right-click for a flare, click a corridor to walk there, Enter to begin,
// R to try again, M to mute. A key press always cancels a click-to-move walk.

import { castFlare, dash, nextFloor, retryRun, startRun } from './world.js';
import { findPath } from './pathfind.js';

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 },
  KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
};

export function createInput() {
  return {
    held: { up: false, down: false, left: false, right: false },
    shift: false,
    onEvent: null,
  };
}

function dirForCode(code) {
  return KEY_DIRS[code] ?? null;
}

/** Wire the listeners; `view` converts a mouse position to a maze cell. */
export function attachInput(canvas, world, input, audio, view) {
  const dirKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  const emit = (events) => {
    if (events && input.onEvent) input.onEvent(events);
  };

  window.addEventListener('keydown', (event) => {
    if (dirKeys.includes(event.code)) event.preventDefault();
    const dir = dirForCode(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.shift = true;
    if (event.repeat) return;

    if (event.code === 'Enter' || event.code === 'Space') {
      if (world.screen === 'title') emit(startRun(world));
      else if (world.screen === 'clear') emit(nextFloor(world));
      else if (world.screen === 'over') emit(retryRun(world));
      else if (world.screen === 'win') emit(retryRun(world));
      if (event.code === 'Space') event.preventDefault();
      return;
    }
    if (event.code === 'KeyR') {
      if (world.screen === 'over' || world.screen === 'win') emit(retryRun(world));
      return;
    }
    if (event.code === 'KeyM') {
      audio.toggleMute();
      return;
    }
    if (event.code === 'KeyF') {
      emit(castFlare(world));
      return;
    }
    if (dir) {
      if (input.shift) {
        emit(dash(world, dir.dx, dir.dy));
        return;
      }
      world.player.path = [];
      if (dir.dy === -1) input.held.up = true;
      if (dir.dy === 1) input.held.down = true;
      if (dir.dx === -1) input.held.left = true;
      if (dir.dx === 1) input.held.right = true;
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.shift = false;
    const dir = dirForCode(event.code);
    if (!dir) return;
    if (dir.dy === -1) input.held.up = false;
    if (dir.dy === 1) input.held.down = false;
    if (dir.dx === -1) input.held.left = false;
    if (dir.dx === 1) input.held.right = false;
  });

  canvas.addEventListener('mousedown', (event) => {
    if (world.screen !== 'play') return;
    const cell = view.cellAt(event.clientX, event.clientY);
    if (!cell) return;
    if (event.button === 2) {
      emit(castFlare(world));
      return;
    }
    if (event.button !== 0) return;
    const path = findPath(world.maze, { x: world.player.cx, y: world.player.cy }, cell);
    if (path) {
      world.player.path = path;
      audio.click();
    }
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}
