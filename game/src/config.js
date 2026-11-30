// Every tuning number of SKYFALL QUARRY lives here: the world's size, the blocks, the player's
// body, the gravity rule and the aether cores that invert it, and the two things in the dark that
// hunt the quarry hand.

/** Fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to fit the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/** The world, in tiles. The main island hangs in a sky with void above and below. */
export const WORLD = { width: 150, height: 80, base: 52 };
/** Gravity inverts on this beat, and again every time a core is taken. */
export const GRAVITY_PERIOD = 45;
/** How many aether cores a run needs. */
export const CORES = 8;
/** Hearts in a run. */
export const MAX_HEALTH = 5;
export const BEST_KEY = 'skyfall-quarry-best';

/**
 * Shade motes: small drifting hunters that steer toward the hand through stone and sky, and that
 * the mining click can cut out of the air. Two clean strikes scatter one.
 */
export const MOTE = {
  max: 6,
  firstSpawn: 9,
  spawnEvery: 7.5,
  speed: 3.2,
  steer: 2.6,
  weave: 2.2,
  hp: 2,
  radius: 0.55,
  damage: 1,
  strikeRange: 1.8,
  strikeDelay: 0.24,
};

/**
 * The void surge: a slab of nothing that climbs out of the floor toward the hand every 30 seconds
 * (or drops from the ceiling when gravity has turned), tracks the hand sideways, and hurts on
 * contact. Slip out of its column, or flip the bell and let it fall behind you.
 */
export const SURGE = {
  period: 30,
  speed: 3.1,
  track: 1.6,
  width: 13,
  depth: 9,
  lead: 13,
  duration: 11,
  damage: 1,
  warning: 5,
};

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const BASALT = 4;
export const ORE = 5;
export const CORE = 6;
export const RUBBLE = 7;
export const TIMBER = 8;
export const LAMP = 9;
export const CRYSTAL = 10;
export const BEDROCK = 11;
export const CANOPY = 12;
export const VINE = 13;
export const MOSS = 14;

/**
 * Each block kind. `solid` stops the player; `loose` rubble falls with gravity; `glow` is the
 * radius in pixels of its additive halo; `hardness` is the seconds of mining it takes.
 */
export const BLOCKS = [
  { name: 'Air', solid: false, loose: false, hardness: 0, color: null, accent: null, glow: 0 },
  { name: 'Meadow turf', solid: true, loose: false, hardness: 0.18, color: '#4f9d52', accent: '#87dc72', glow: 0 },
  { name: 'Loam', solid: true, loose: false, hardness: 0.22, color: '#7d5235', accent: '#5b3927', glow: 0 },
  { name: 'Slate', solid: true, loose: false, hardness: 0.42, color: '#596479', accent: '#7f8ca5', glow: 0 },
  { name: 'Basalt', solid: true, loose: false, hardness: 0.55, color: '#2f3446', accent: '#454c63', glow: 0 },
  { name: 'Lumen ore', solid: true, loose: false, hardness: 0.62, color: '#3c7f80', accent: '#6bffce', glow: 74 },
  { name: 'Aether core', solid: false, loose: false, hardness: 0, color: '#c9a6ff', accent: '#8ff7ff', glow: 124 },
  { name: 'Rubble', solid: true, loose: true, hardness: 0.2, color: '#7a6c5b', accent: '#a0917c', glow: 0 },
  { name: 'Aether timber', solid: true, loose: false, hardness: 0.3, color: '#a97445', accent: '#d39a62', glow: 0 },
  { name: 'Sunlamp', solid: true, loose: false, hardness: 0.18, color: '#ffc85e', accent: '#fff1b8', glow: 104 },
  { name: 'Aether crystal', solid: true, loose: false, hardness: 0.48, color: '#7d55c7', accent: '#8ff3ff', glow: 66 },
  { name: 'Voidstone', solid: true, loose: false, hardness: Infinity, color: '#1b1e28', accent: '#2a2f3f', glow: 0 },
  { name: 'Sky canopy', solid: true, loose: false, hardness: 0.14, color: '#36784f', accent: '#54a86e', glow: 0 },
  { name: 'Hanging vine', solid: false, loose: false, hardness: 0.08, color: '#4f9a63', accent: '#79c184', glow: 0 },
  { name: 'Moss turf', solid: true, loose: false, hardness: 0.18, color: '#4b8a4e', accent: '#74bc67', glow: 0 },
];

/** The blocks carried in the hotbar, in order (keys 1 to 3). */
export const HOTBAR = [TIMBER, STONE, LAMP];

export const PLAYER = {
  width: 0.72,
  height: 1.72,
  speed: 6.3,
  jump: 12.4,
  gravity: 34,
  maxFall: 27,
  reach: 5.4,
  coyote: 0.1,
};

/** Points for what the quarry hand does. */
export const POINTS = {
  block: 2,
  ore: 25,
  crystal: 15,
  core: 500,
  place: 6,
  rubble: 4,
  mote: 45,
  moteKill: 160,
  surge: 220,
};
