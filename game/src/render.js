// Everything the eye sees: the hedge maze, the lantern's circle of light,
// the embers and the gate, the wisps, the parchment map that fills as you
// go, the run's numbers, and the title, clear, win and game-over screens.
// One canvas, one logical size (1280x720), scaled to the window.

import { FIELD, FONT, FONT_DISPLAY, MAZE_AREA, PALETTE, PANEL } from './config.js';
import { cellIndex, hasWall } from './maze.js';
import { hash2 } from './random.js';
import { formatTime, lightRadius, mapCoverage } from './world.js';

/** Where the maze sits on the canvas, for a world of this floor's size. */
export function mazeOrigin(world) {
  const m = world.maze;
  return {
    x: MAZE_AREA.x + (MAZE_AREA.width - m.cols * world.cell) / 2,
    y: MAZE_AREA.y + (MAZE_AREA.height - m.rows * world.cell) / 2,
    cell: world.cell,
  };
}

/** Convert a mouse position on the canvas to a maze cell, or null. */
export function cellAtPoint(canvas, world, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const lx = ((clientX - rect.left) / rect.width) * FIELD.width;
  const ly = ((clientY - rect.top) / rect.height) * FIELD.height;
  const o = mazeOrigin(world);
  const cx = Math.floor((lx - o.x) / o.cell);
  const cy = Math.floor((ly - o.y) / o.cell);
  if (cx < 0 || cy < 0 || cx >= world.maze.cols || cy >= world.maze.rows) return null;
  return { x: cx, y: cy };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHedgeWall(ctx, x, y, w, h, saltX, saltY) {
  ctx.fillStyle = PALETTE.hedge;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PALETTE.hedgeTop;
  ctx.fillRect(x, y, w, Math.max(2, h * 0.18));
  ctx.fillStyle = PALETTE.hedgeDark;
  ctx.fillRect(x, y + h - Math.max(2, h * 0.14), w, Math.max(2, h * 0.14));
  // Leafy speckles, the same on every visit to this cell.
  ctx.fillStyle = PALETTE.leaf;
  for (let i = 0; i < 5; i += 1) {
    const sx = x + hash2(saltX, saltY, i * 3 + 1) * (w - 4) + 2;
    const sy = y + h * 0.25 + hash2(saltX, saltY, i * 3 + 2) * (h * 0.6);
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1.2, w * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMazeFloor(ctx, world) {
  const m = world.maze;
  const o = mazeOrigin(world);
  const c = o.cell;
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(o.x, o.y, m.cols * c, m.rows * c);
  for (let y = 0; y < m.rows; y += 1) {
    for (let x = 0; x < m.cols; x += 1) {
      const px = o.x + x * c;
      const py = o.y + y * c;
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = PALETTE.path;
        ctx.fillRect(px, py, c, c);
      }
      if (hash2(x, y, 99) > 0.86) {
        ctx.fillStyle = PALETTE.floorDark;
        ctx.beginPath();
        ctx.arc(px + c * 0.3, py + c * 0.6, c * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      // Walls: draw the north and west edge of each cell, plus the outer rim.
      if (hasWall(m, x, y, 1)) drawHedgeWall(ctx, px - 2, py - 2, c + 4, 5, x, y);
      if (hasWall(m, x, y, 8)) drawHedgeWall(ctx, px - 2, py - 2, 5, c + 4, x, y);
      if (y === m.rows - 1 && hasWall(m, x, y, 4)) drawHedgeWall(ctx, px - 2, py + c - 3, c + 4, 5, x, y);
      if (x === m.cols - 1 && hasWall(m, x, y, 2)) drawHedgeWall(ctx, px + c - 3, py - 2, 5, c + 4, x, y);
    }
  }
}

function drawThorns(ctx, world) {
  const m = world.maze;
  const o = mazeOrigin(world);
  const c = o.cell;
  ctx.strokeStyle = PALETTE.thorn;
  ctx.lineWidth = Math.max(1.5, c * 0.06);
  ctx.lineCap = 'round';
  for (const key of m.thorns) {
    const [x, y] = key.split(',').map(Number);
    const px = o.x + x * c;
    const py = o.y + y * c;
    for (let i = 0; i < 4; i += 1) {
      const a = hash2(x, y, i + 5) * Math.PI * 2;
      const r = c * (0.18 + hash2(x, y, i + 11) * 0.2);
      ctx.beginPath();
      ctx.moveTo(px + c / 2, py + c / 2);
      ctx.lineTo(px + c / 2 + Math.cos(a) * r, py + c / 2 + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.thorn;
    ctx.beginPath();
    ctx.arc(px + c / 2, py + c / 2, c * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEmbers(ctx, world, now) {
  const m = world.maze;
  const o = mazeOrigin(world);
  const c = o.cell;
  for (const ember of m.embers) {
    if (ember.taken) continue;
    const px = o.x + (ember.x + 0.5) * c;
    const py = o.y + (ember.y + 0.5) * c;
    const pulse = 1 + Math.sin(now * 3 + ember.x) * 0.12;
    const glow = ctx.createRadialGradient(px, py, 0, px, py, c * 0.7);
    glow.addColorStop(0, 'rgba(255, 180, 80, 0.55)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, c * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.arc(px, py - c * 0.05, c * 0.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.emberCore;
    ctx.beginPath();
    ctx.arc(px, py - c * 0.08, c * 0.1 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGate(ctx, world, now) {
  const m = world.maze;
  const o = mazeOrigin(world);
  const c = o.cell;
  const px = o.x + (m.exit.x + 0.5) * c;
  const py = o.y + (m.exit.y + 0.5) * c;
  const open = world.gateOpen;
  if (open) {
    const pulse = 0.5 + Math.sin(now * 2.5) * 0.2;
    const glow = ctx.createRadialGradient(px, py, 0, px, py, c * 1.6);
    glow.addColorStop(0, `rgba(242, 201, 76, ${pulse})`);
    glow.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, c * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stone arch.
  ctx.fillStyle = '#3a3f55';
  ctx.beginPath();
  ctx.arc(px, py + c * 0.1, c * 0.42, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(px - c * 0.42, py + c * 0.1, c * 0.16, c * 0.34);
  ctx.fillRect(px + c * 0.26, py + c * 0.1, c * 0.16, c * 0.34);
  ctx.fillStyle = open ? PALETTE.gold : '#6b6f82';
  ctx.beginPath();
  ctx.arc(px, py + c * 0.18, c * 0.2, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(px - c * 0.2, py + c * 0.18, c * 0.4, c * 0.26);
  if (!open) {
    // Chains across a sealed gate.
    ctx.strokeStyle = '#20242f';
    ctx.lineWidth = Math.max(2, c * 0.07);
    ctx.beginPath();
    ctx.moveTo(px - c * 0.2, py + c * 0.1);
    ctx.lineTo(px + c * 0.2, py + c * 0.4);
    ctx.moveTo(px + c * 0.2, py + c * 0.1);
    ctx.lineTo(px - c * 0.2, py + c * 0.4);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fff6d8';
    ctx.font = `bold ${Math.round(c * 0.3)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', px, py - c * 0.42);
  }
}

function drawWisps(ctx, world, now) {
  const o = mazeOrigin(world);
  const c = o.cell;
  for (const wisp of world.wisps) {
    const px = o.x + (wisp.px + 0.5) * c;
    const py = o.y + (wisp.py + 0.5) * c + Math.sin(now * 4 + wisp.seed) * c * 0.06;
    const glow = ctx.createRadialGradient(px, py, 0, px, py, c * 0.8);
    glow.addColorStop(0, 'rgba(155, 231, 255, 0.5)');
    glow.addColorStop(1, 'rgba(155, 231, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, c * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wisp;
    ctx.beginPath();
    ctx.arc(px, py, c * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wispCore;
    ctx.beginPath();
    ctx.arc(px, py - c * 0.04, c * 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Two cold eyes.
    ctx.fillStyle = '#0d1020';
    ctx.beginPath();
    ctx.arc(px - c * 0.07, py - c * 0.02, c * 0.035, 0, Math.PI * 2);
    ctx.arc(px + c * 0.07, py - c * 0.02, c * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world, now) {
  const o = mazeOrigin(world);
  const c = o.cell;
  const p = world.player;
  const px = o.x + (p.px + 0.5) * c;
  const py = o.y + (p.py + 0.5) * c;
  const bob = Math.sin(now * 6) * c * 0.02;
  const blink = world.time < world.invulnerableUntil && Math.floor(now * 12) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.35;
  // Warm lantern glow under the bearer.
  const glow = ctx.createRadialGradient(px, py, 0, px, py, c * 0.9);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.5)');
  glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, c * 0.9, 0, Math.PI * 2);
  ctx.fill();
  // Hooded cloak.
  ctx.fillStyle = PALETTE.cloak;
  ctx.beginPath();
  ctx.moveTo(px, py - c * 0.34 + bob);
  ctx.quadraticCurveTo(px + c * 0.3, py - c * 0.1 + bob, px + c * 0.24, py + c * 0.3 + bob);
  ctx.lineTo(px - c * 0.24, py + c * 0.3 + bob);
  ctx.quadraticCurveTo(px - c * 0.3, py - c * 0.1 + bob, px, py - c * 0.34 + bob);
  ctx.fill();
  // Face and lantern.
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(px, py - c * 0.1 + bob, c * 0.13, 0, Math.PI * 2);
  ctx.fill();
  const lx = px + p.facing * c * 0.34;
  ctx.fillStyle = '#2b2118';
  ctx.fillRect(lx - c * 0.05, py + c * 0.05 + bob, c * 0.1, c * 0.16);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(lx - c * 0.035, py + c * 0.08 + bob, c * 0.07, c * 0.1);
  ctx.globalAlpha = 1;
}

function drawDarkness(ctx, world) {
  const o = mazeOrigin(world);
  const c = o.cell;
  const p = world.player;
  const px = o.x + (p.px + 0.5) * c;
  const py = o.y + (p.py + 0.5) * c;
  const radius = lightRadius(world);
  ctx.save();
  ctx.beginPath();
  ctx.rect(o.x, o.y, world.maze.cols * c, world.maze.rows * c);
  ctx.clip();
  const dark = ctx.createRadialGradient(px, py, radius * 0.45, px, py, radius);
  dark.addColorStop(0, 'rgba(7, 9, 18, 0)');
  dark.addColorStop(0.6, 'rgba(7, 9, 18, 0.28)');
  dark.addColorStop(1, 'rgba(7, 9, 18, 0.88)');
  ctx.fillStyle = dark;
  ctx.fillRect(o.x, o.y, world.maze.cols * c, world.maze.rows * c);
  ctx.restore();
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, 48);
  ctx.fillStyle = PALETTE.panelLine;
  ctx.fillRect(0, 48, FIELD.width, 2);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 22px ${FONT_DISPLAY}`;
  ctx.fillText('EMBERLIGHT MAZE', 24, 26);

  const items = [
    ['FLOOR', `${world.levelIndex + 1} / 5`],
    ['TIME', formatTime(world.time)],
    ['MOVES', String(world.totalMoves)],
    ['EMBERS', `${world.embersGot} / ${world.embersTotal}`],
  ];
  let x = 560;
  ctx.textAlign = 'left';
  for (const [label, value] of items) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(label, x, 16);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(value, x, 35);
    x += label === 'TIME' ? 110 : 96;
  }
  // Oil gauge.
  const gx = 1010;
  const gw = 190;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.fillText('LANTERN OIL', gx, 16);
  ctx.fillStyle = '#0a0d1a';
  roundRect(ctx, gx, 24, gw, 14, 7);
  ctx.fill();
  const oilW = Math.max(0, (world.oil / 100) * gw);
  ctx.fillStyle = world.oil < 25 ? PALETTE.danger : PALETTE.gold;
  if (oilW > 0) {
    roundRect(ctx, gx, 24, oilW, 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = world.oil < 25 ? PALETTE.danger : PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(world.oil)}%`, gx + gw + 44, 32);
  ctx.textAlign = 'left';
}

function drawPanel(ctx, world) {
  const m = world.maze;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelLine;
  ctx.lineWidth = 1;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 10);
  ctx.stroke();

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('THE MAP — FILLS AS YOU GO', PANEL.x + 18, PANEL.y + 30);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`${Math.round(mapCoverage(world) * 100)}% explored`, PANEL.x + 18, PANEL.y + 50);

  // Parchment minimap.
  const mapX = PANEL.x + 18;
  const mapY = PANEL.y + 62;
  const mapW = PANEL.width - 36;
  const mapH = 300;
  const cell = Math.min(mapW / m.cols, mapH / m.rows);
  const ox = mapX + (mapW - m.cols * cell) / 2;
  const oy = mapY + (mapH - m.rows * cell) / 2;
  ctx.fillStyle = PALETTE.parchmentDark;
  roundRect(ctx, mapX - 6, mapY - 6, mapW + 12, mapH + 12, 8);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.fillRect(ox, oy, m.cols * cell, m.rows * cell);
  for (let y = 0; y < m.rows; y += 1) {
    for (let x = 0; x < m.cols; x += 1) {
      if (!world.visited[cellIndex(m, x, y)]) continue;
      ctx.fillStyle = PALETTE.parchment;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  // Exit, once discovered or unsealed.
  const exitSeen = world.gateOpen || world.visited[cellIndex(m, m.exit.x, m.exit.y)];
  if (exitSeen) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(ox + (m.exit.x + 0.5) * cell, oy + (m.exit.y + 0.5) * cell, Math.max(4, cell * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5c10';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Uncollected embers on explored ground.
  for (const ember of m.embers) {
    if (ember.taken || !world.visited[cellIndex(m, ember.x, ember.y)]) continue;
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.arc(ox + (ember.x + 0.5) * cell, oy + (ember.y + 0.5) * cell, Math.max(3, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  // The bearer.
  ctx.fillStyle = '#b3372e';
  ctx.beginPath();
  ctx.arc(ox + (world.player.cx + 0.5) * cell, oy + (world.player.cy + 0.5) * cell, Math.max(4, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Legend and hints.
  const ly = PANEL.y + 396;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('HOW TO PLAY', PANEL.x + 18, ly);
  const lines = [
    'Walk with WASD or arrow keys — or click a corridor.',
    'Gather every ember to unseal the golden gate.',
    'Shift + direction dashes two cells (costs oil).',
    'F or right-click: a flare lights the whole maze.',
    'Thorns drink your oil. Wisps steal time — and embers.',
    'Empty oil? The dark takes you. Mind the gauge.',
  ];
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12.5px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText('•  ' + line, PANEL.x + 18, ly + 22 + i * 19));

  const by = PANEL.y + PANEL.height - 18;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  if (world.best) {
    ctx.fillText(`Best run: ${formatTime(world.best.seconds)}  ·  ${world.best.moves} moves`, PANEL.x + 18, by);
  } else {
    ctx.fillText('No finished run yet — the maze is waiting.', PANEL.x + 18, by);
  }
}

function drawHintBar(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12.5px ${FONT}`;
  const gate = world.gateOpen
    ? 'The gate stands open — run for the gold!'
    : `Find ${world.embersTotal - world.embersGot} more ember${world.embersTotal - world.embersGot === 1 ? '' : 's'} to unseal the gate.`;
  ctx.fillText(gate, MAZE_AREA.x + MAZE_AREA.width / 2, FIELD.height - 10);
  ctx.textAlign = 'left';
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(7, 9, 18, ${alpha})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function centredBox(ctx, w, h) {
  const x = (FIELD.width - w) / 2;
  const y = (FIELD.height - h) / 2;
  ctx.fillStyle = 'rgba(13, 16, 32, 0.94)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  return { x, y };
}

function drawTitle(ctx, world) {
  overlay(ctx, 0.55);
  const box = centredBox(ctx, 640, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 54px ${FONT_DISPLAY}`;
  ctx.fillText('EMBERLIGHT', FIELD.width / 2, box.y + 92);
  ctx.font = `bold 54px ${FONT_DISPLAY}`;
  ctx.fillText('MAZE', FIELD.width / 2, box.y + 152);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('Five floors of hedge, dark and gold. Your lantern is small —', FIELD.width / 2, box.y + 196);
  ctx.fillText('your map grows with every step. Light the gate and escape.', FIELD.width / 2, box.y + 220);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText('WASD / arrows to walk  ·  click a corridor to go there', FIELD.width / 2, box.y + 262);
  ctx.fillText('Shift + direction dashes  ·  F flares the maze  ·  M mutes', FIELD.width / 2, box.y + 286);
  if (world.best) {
    ctx.fillStyle = PALETTE.ok;
    ctx.fillText(`Best run: ${formatTime(world.best.seconds)} in ${world.best.moves} moves`, FIELD.width / 2, box.y + 322);
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 19px ${FONT}`;
  const blink = Math.floor(world.time * 1.4) % 2 === 0;
  if (blink || world.screen !== 'title') ctx.fillText('—  PRESS ENTER OR CLICK TO BEGIN  —', FIELD.width / 2, box.y + 372);
  ctx.textAlign = 'left';
}

function drawClear(ctx, world) {
  overlay(ctx, 0.45);
  const box = centredBox(ctx, 560, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 40px ${FONT_DISPLAY}`;
  ctx.fillText(`FLOOR ${world.levelIndex + 1} CLEARED`, FIELD.width / 2, box.y + 78);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `17px ${FONT}`;
  ctx.fillText(`Time ${formatTime(world.time)}  ·  ${world.totalMoves} moves  ·  oil left ${Math.ceil(world.oil)}%`, FIELD.width / 2, box.y + 128);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText(
    world.levelIndex + 1 < 5 ? 'The next floor is bigger, darker, and hungrier.' : '',
    FIELD.width / 2,
    box.y + 164,
  );
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('—  PRESS ENTER FOR THE NEXT FLOOR  —', FIELD.width / 2, box.y + 224);
  ctx.textAlign = 'left';
}

function drawWin(ctx, world) {
  overlay(ctx, 0.6);
  const box = centredBox(ctx, 640, 400);
  const s = world.runStats ?? { seconds: world.time, moves: world.totalMoves, oilLeft: 0 };
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 46px ${FONT_DISPLAY}`;
  ctx.fillText('THE MAZE IS LIT', FIELD.width / 2, box.y + 84);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Five floors, one lantern, and the dawn at the last gate.', FIELD.width / 2, box.y + 124);
  const stars = s.seconds < 240 ? '★★★' : s.seconds < 360 ? '★★☆' : '★☆☆';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `34px ${FONT}`;
  ctx.fillText(stars, FIELD.width / 2, box.y + 176);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(`TIME  ${formatTime(s.seconds)}     MOVES  ${s.moves}     OIL LEFT  ${s.oilLeft}%`, FIELD.width / 2, box.y + 224);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText('Press R to run the maze again — faster, with less oil to spare.', FIELD.width / 2, box.y + 268);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('—  PRESS R TO PLAY AGAIN  —', FIELD.width / 2, box.y + 330);
  ctx.textAlign = 'left';
}

function drawOver(ctx, world) {
  overlay(ctx, 0.72);
  const box = centredBox(ctx, 560, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = `bold 42px ${FONT_DISPLAY}`;
  ctx.fillText('THE DARK TAKES YOU', FIELD.width / 2, box.y + 82);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('Your lantern went out on floor ' + (world.levelIndex + 1) + '.', FIELD.width / 2, box.y + 130);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText(`You lasted ${formatTime(world.time)} and ${world.totalMoves} moves.`, FIELD.width / 2, box.y + 160);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('—  PRESS R TO LIGHT THE LANTERN AGAIN  —', FIELD.width / 2, box.y + 224);
  ctx.textAlign = 'left';
}

/** Draw the whole game for the moment `now` (seconds, for animation). */
export function drawGame(ctx, world, now) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.night;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  if (world.shake > 0) {
    const s = world.shake * 14;
    ctx.save();
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawMazeFloor(ctx, world);
  drawThorns(ctx, world);
  drawEmbers(ctx, world, now);
  drawGate(ctx, world, now);
  drawWisps(ctx, world, now);
  drawPlayer(ctx, world, now);
  if (world.screen === 'play' || world.screen === 'clear') drawDarkness(ctx, world);
  if (world.shake > 0) ctx.restore();
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(155, 231, 255, ${world.flash * 0.35})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
  drawTopBar(ctx, world);
  drawPanel(ctx, world);
  drawHintBar(ctx, world);
  if (world.screen === 'title') drawTitle(ctx, world);
  else if (world.screen === 'clear') drawClear(ctx, world);
  else if (world.screen === 'win') drawWin(ctx, world);
  else if (world.screen === 'over') drawOver(ctx, world);
}
