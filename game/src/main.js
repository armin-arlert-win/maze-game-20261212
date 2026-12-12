// Boot and the game loop. With ?shot=start|play|gate|end the page stages
// one deterministic scene and draws it once, for screenshots; without it,
// it runs the interactive game at a fixed 60 Hz step.

import { FIELD, STEP } from './config.js';
import { attachInput, createInput } from './input.js';
import {
  createAudio,
  playClear,
  playDash,
  playEmber,
  playFlare,
  playGateOpen,
  playOver,
  playStart,
  playStep,
  playThorn,
  playWin,
  playWisp,
  playClick,
  toggleMute,
} from './audio.js';
import { cellAtPoint, drawGame } from './render.js';
import { stageShot } from './shots.js';
import {
  EVENT_CLEAR,
  EVENT_DASH,
  EVENT_EMBER,
  EVENT_FLARE,
  EVENT_GATE_OPEN,
  EVENT_OVER,
  EVENT_START,
  EVENT_STEP,
  EVENT_THORN,
  EVENT_WIN,
  EVENT_WISP,
  createWorld,
  nextFloor,
  retryRun,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;
const shot = params.get('shot');

const world = createWorld(seed);
const audio = createAudio();
const input = createInput();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function reactToEvents(events) {
  if (!events) return;
  if (events & EVENT_STEP) playStep(audio);
  if (events & EVENT_EMBER) playEmber(audio);
  if (events & EVENT_GATE_OPEN) playGateOpen(audio);
  if (events & EVENT_THORN) playThorn(audio);
  if (events & EVENT_WISP) playWisp(audio);
  if (events & EVENT_FLARE) playFlare(audio);
  if (events & EVENT_DASH) playDash(audio);
  if (events & EVENT_START) playStart(audio);
  if (events & EVENT_CLEAR) {
    playClear(audio);
    announce(`Floor ${world.levelIndex + 1} cleared. Press Enter for the next floor.`);
  }
  if (events & EVENT_WIN) {
    playWin(audio);
    announce('You escaped the maze. Press R to play again.');
  }
  if (events & EVENT_OVER) {
    playOver(audio);
    announce('The dark takes you. Press R to try again.');
  }
}

if (shot) {
  // Screenshot mode: stage the scene, draw it once, and stop. No audio, no
  // loop, no input — the frame is the game itself, mid-rule.
  const staged = stageShot(shot, world);
  drawGame(ctx, world, world.time + 0.5);
  document.title = `Emberlight Maze — ${shot}`;
  window.__shot = staged.screen;
} else {
  const view = { cellAt: (x, y) => cellAtPoint(canvas, world, x, y) };
  input.onEvent = reactToEvents;
  attachInput(canvas, world, input, { toggleMute: () => toggleMute(audio), click: () => playClick(audio) }, view);
  canvas.addEventListener('pointerdown', () => {
    if (world.screen === 'title') reactToEvents(startRun(world));
    else if (world.screen === 'clear') reactToEvents(nextFloor(world));
    else if (world.screen === 'over' || world.screen === 'win') reactToEvents(retryRun(world));
  });
  announce('Emberlight Maze. Press Enter to begin.');

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      reactToEvents(stepWorld(world, STEP, input.held));
    }
    drawGame(ctx, world, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
