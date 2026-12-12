// Small deterministic randomness: one seeded generator per maze, so the same
// seed always grows the same maze, and one stable hash for decoration that
// never needs a generator at all.

/** mulberry32: a tiny seeded generator with a long, even period. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 0..1 speckle for the cell at (x, y) on layer `salt`. */
export function hash2(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** In-place Fisher-Yates shuffle driven by `rng`. */
export function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

/** Pick one entry of `list` with `rng`. */
export function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}
