// Breadth-first routes over a carved maze: the click-to-move path and the
// autopilot's route. A route is a list of cells after the starting cell.

import { cellIndex, openNeighbours } from './maze.js';

/** Shortest walked route from `from` to `to`, or null when none exists. */
export function findPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[from.x, from.y]];
  prev[cellIndex(maze, from.x, from.y)] = cellIndex(maze, from.x, from.y);
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head];
    for (const [nx, ny] of openNeighbours(maze, x, y)) {
      const ni = cellIndex(maze, nx, ny);
      if (prev[ni] !== -1) continue;
      prev[ni] = cellIndex(maze, x, y);
      if (nx === to.x && ny === to.y) {
        const path = [{ x: nx, y: ny }];
        let cur = cellIndex(maze, x, y);
        while (cur !== cellIndex(maze, from.x, from.y)) {
          path.unshift({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
          cur = prev[cur];
        }
        return path;
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

/** The next cell on the shortest route from `from` to `to`, or null. */
export function nextStepToward(maze, from, to) {
  const path = findPath(maze, from, to);
  return path && path.length > 0 ? path[0] : null;
}

/**
 * Cheapest route from `from` to `to` where `cost(x, y)` prices stepping onto
 * a cell (1 for open floor, more for thorns or wisp-haunted corridors).
 * Dijkstra over the maze; returns the cells after `from`, or null.
 */
export function findCheapPath(maze, from, to, cost) {
  if (from.x === to.x && from.y === to.y) return [];
  const n = maze.cols * maze.rows;
  const best = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n);
  const start = cellIndex(maze, from.x, from.y);
  const goal = cellIndex(maze, to.x, to.y);
  best[start] = 0;
  for (;;) {
    let cur = -1;
    let curCost = Infinity;
    for (let i = 0; i < n; i += 1) {
      if (!done[i] && best[i] < curCost) {
        curCost = best[i];
        cur = i;
      }
    }
    if (cur === -1 || cur === goal) break;
    done[cur] = 1;
    const cx = cur % maze.cols;
    const cy = Math.floor(cur / maze.cols);
    for (const [nx, ny] of openNeighbours(maze, cx, cy)) {
      const ni = cellIndex(maze, nx, ny);
      const c = best[cur] + cost(nx, ny);
      if (c < best[ni]) {
        best[ni] = c;
        prev[ni] = cur;
      }
    }
  }
  if (!Number.isFinite(best[goal])) return null;
  const path = [];
  let cur = goal;
  while (cur !== start) {
    path.unshift({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
    cur = prev[cur];
  }
  return path;
}
