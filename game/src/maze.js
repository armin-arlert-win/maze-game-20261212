// Maze growing and placement: a perfect maze (exactly one route between any
// two cells) carved by recursive backtracker, then the start, the exit gate,
// the embers and the thorns placed on it by walking distance from the start,
// so every ember and the gate are always reachable and never adjacent to
// the start.

import { mulberry32, pick, shuffle } from './random.js';

export const DIR_N = 1;
export const DIR_E = 2;
export const DIR_S = 4;
export const DIR_W = 8;
export const DIRS = [
  { dx: 0, dy: -1, bit: DIR_N, opposite: DIR_S },
  { dx: 1, dy: 0, bit: DIR_E, opposite: DIR_W },
  { dx: 0, dy: 1, bit: DIR_S, opposite: DIR_N },
  { dx: -1, dy: 0, bit: DIR_W, opposite: DIR_E },
];

/** Cell index of (x, y) in a maze `cols` wide. */
export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

/** True when the wall on `dir`'s side of cell (x, y) still stands. */
export function hasWall(maze, x, y, dirBit) {
  return (maze.walls[cellIndex(maze, x, y)] & dirBit) !== 0;
}

/** The open neighbours of a cell: [x, y, dirBit] triples. */
export function openNeighbours(maze, x, y) {
  const out = [];
  for (const d of DIRS) {
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    if (!hasWall(maze, x, y, d.bit)) out.push([nx, ny, d.bit]);
  }
  return out;
}

/** Breadth-first distances from (sx, sy) over the carved maze. */
export function bfsDistances(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    const d = dist[cellIndex(maze, x, y)];
    for (const [nx, ny] of openNeighbours(maze, x, y)) {
      if (dist[cellIndex(maze, nx, ny)] !== -1) continue;
      dist[cellIndex(maze, nx, ny)] = d + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

/** Carve a perfect maze of cols x rows with `rng`. */
export function carveMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(DIR_N | DIR_E | DIR_S | DIR_W);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (seen[ny * cols + nx]) continue;
      options.push(d);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = pick(options, rng);
    const nx = x + d.dx;
    const ny = y + d.dy;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opposite;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  return walls;
}

/**
 * Grow one floor's maze and place its pieces. `seed` fixes the whole floor,
 * so a screenshot seed always shows the same maze.
 */
export function generateMaze(cols, rows, emberCount, wispCount, thornCount, seed) {
  const rng = mulberry32(seed);
  const walls = carveMaze(cols, rows, rng);
  const maze = { cols, rows, walls, seed };
  const start = { x: 0, y: rows - 1 };
  const dist = bfsDistances(maze, start.x, start.y);

  // The exit is the cell farthest from the start by walked route.
  let exit = { x: cols - 1, y: 0 };
  let far = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const d = dist[cellIndex(maze, x, y)];
      if (d > far) {
        far = d;
        exit = { x, y };
      }
    }
  }

  const farCells = [];
  const midCells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const d = dist[cellIndex(maze, x, y)];
      if (d < 3 || (x === exit.x && y === exit.y)) continue;
      if (d >= far * 0.55) farCells.push({ x, y, d });
      else if (d >= far * 0.25) midCells.push({ x, y, d });
    }
  }
  shuffle(farCells, rng);
  shuffle(midCells, rng);

  // Embers sit far apart on the long routes, never bunched together.
  const embers = [];
  const taken = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  const emberPool = farCells.concat(midCells);
  for (const cell of emberPool) {
    if (embers.length >= emberCount) break;
    const key = `${cell.x},${cell.y}`;
    if (taken.has(key)) continue;
    if (embers.some((e) => Math.abs(e.x - cell.x) + Math.abs(e.y - cell.y) < 4)) continue;
    taken.add(key);
    embers.push({ x: cell.x, y: cell.y, taken: false });
  }
  // A cramped maze can starve the spread rule; fill from what is left.
  for (const cell of emberPool) {
    if (embers.length >= emberCount) break;
    const key = `${cell.x},${cell.y}`;
    if (taken.has(key)) continue;
    taken.add(key);
    embers.push({ x: cell.x, y: cell.y, taken: false });
  }

  // Thorns grow on ordinary floor, never on the start, the exit or an ember.
  const thornPool = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const key = `${x},${y}`;
      if (taken.has(key)) continue;
      if (dist[cellIndex(maze, x, y)] < 2) continue;
      thornPool.push({ x, y });
    }
  }
  shuffle(thornPool, rng);
  const thorns = new Set(thornPool.slice(0, thornCount).map((c) => `${c.x},${c.y}`));

  // Wisps start deep in the maze, away from the entrance.
  const wispSpawns = [];
  for (const cell of farCells) {
    if (wispSpawns.length >= wispCount) break;
    const key = `${cell.x},${cell.y}`;
    if (taken.has(key)) continue;
    wispSpawns.push({ x: cell.x, y: cell.y });
  }

  return { ...maze, start, exit, farthest: far, embers, thorns, wispSpawns };
}
