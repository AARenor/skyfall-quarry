// Deterministic randomness: a small seeded generator for the world, and a stable hash of a tile
// coordinate so every block's texture is drawn the same way on every frame and every machine.

export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [0, 1) from a tile coordinate, stable for the life of the page. */
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A repeatable integer hash, used to choose decoration variants. */
export function hashInt(x, y, salt = 0) {
  return Math.floor(hash2(x + salt * 101, y - salt * 57) * 0x7fffffff);
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}
