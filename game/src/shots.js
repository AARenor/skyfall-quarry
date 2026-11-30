// Deterministic screenshot scenes behind ?shot=cover|mine|flip|island|win. Each one builds a real
// state from the seeded world and stages the camera, blocks, particles and HUD, then the renderer
// paints it twice and sets window.__shotReady. No scene waits for a click or a timer.
import {
  AIR,
  CORE,
  CORES,
  CRYSTAL,
  LAMP,
  MOSS,
  ORE,
  PLAYER,
  POINTS,
  STONE,
  TIMBER,
  TILE,
  VIEW,
} from './config.js';
import { MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { clamp } from './random.js';

function setCamera(game, tx, ty) {
  game.camera.x = clamp(tx - VIEW.width / 2, 0, game.world.width * TILE - VIEW.width);
  game.camera.y = clamp(ty - VIEW.height / 2, 0, game.world.height * TILE - VIEW.height);
}

function stand(game, x, y) {
  game.player.place(x + 0.14, y);
  game.player.body.onGround = true;
}

function addCoreAt(game, x, y) {
  const { world, run } = game;
  if (world.get(x, y) !== AIR) return false;
  world.set(x, y, CORE);
  world.state.cores.push({ x, y, taken: false });
  run.cores += 1;
  return true;
}

/**
 * The cover: an upside-down island with a timber bridge along its underside, the quarry hand
 * standing on it, shade motes closing in, and a void surge falling out of the ceiling behind
 * them. The left of the frame is kept for the wordmark by the renderer.
 */
function stageCover(game) {
  const { world, run } = game;
  run.mode = MODE_TITLE;
  run.coverShowcase = true;
  run.gravity = -1;
  run.skyMix = 1;
  run.gravityTimer = 27.4;
  run.cores = 4;
  run.health = 4;
  run.score = 2860;
  run.time = 96;
  run.elapsed = 14;
  run.flips = 2;
  run.banner = '';
  run.bannerTime = 0;

  const islands = world.state.skyIslands;
  const island = islands[2] ?? islands[0];
  if (!island || island.columns.length === 0) return { mouse: { x: VIEW.width * 0.8, y: VIEW.height * 0.6 } };
  const col = island.columns[Math.floor(island.columns.length * 0.55)];
  const bridgeY = col.bottom + 1;
  const span = 12;

  // The bridge: timber along the island's underside, a stone footing and a sunlamp hung below.
  for (let i = -3; i <= span; i += 1) {
    const x = col.x + i;
    if (world.get(x, bridgeY) === AIR) world.set(x, bridgeY, TIMBER);
    if (i === 0 || i === span) {
      for (let h = 1; h <= 2; h += 1) if (world.get(x, bridgeY + h) === AIR) world.set(x, bridgeY + h, STONE);
    }
  }
  if (world.get(col.x - 4, bridgeY + 1) === AIR) world.set(col.x - 4, bridgeY + 1, LAMP);
  if (world.get(col.x + 9, bridgeY + 1) === AIR) world.set(col.x + 9, bridgeY + 1, LAMP);
  // The pickup on the bridge: a core in reach of the hand.
  const picked = addCoreAt(game, col.x + 6, bridgeY + 1);

  // The hand stands on the underside, boots to the timber, facing the motes.
  game.player.place(col.x + 2.4, bridgeY + 1.001);
  const body = game.player.body;
  body.onGround = true;
  body.vy = 0;
  body.facing = 1;
  body.coyote = 0;

  // Three shades hunting the lamp, staged so the eye meets them on the right of the mark.
  game.spawnMote(col.x + 7.4, bridgeY + 3.4, { phase: 1.1 });
  game.spawnMote(col.x + 10.6, bridgeY + 5.8, { hp: 1, phase: 3.9 });
  game.spawnMote(col.x + 4.4, bridgeY + 8.2, { phase: 5.4 });

  // A void surge dropping from the ceiling behind the bridge: the floor direction is above.
  const surge = game.startSurge();
  if (surge) {
    surge.x = col.x + 8.2;
    surge.front = bridgeY - 6.4;
    surge.dir = 1;
    surge.age = 1.5;
    game.run.surgeDanger = 0.62;
  }

  game.camera.x = clamp((col.x + 1.6) * TILE - VIEW.width * 0.66, 0, world.width * TILE - VIEW.width);
  game.camera.y = clamp((bridgeY + 4) * TILE - VIEW.height * 0.58, 0, world.height * TILE - VIEW.height);

  for (let i = 0; i < 16; i += 1) {
    game.particles.mote(col.x - 5 + i * 1.7, bridgeY + 6 - (i % 5) * 1.1);
  }
  for (let i = 0; i < 10; i += 1) {
    game.particles.spark(col.x + 6.5, bridgeY + 1.5, i % 3 === 0 ? '#ffe9a8' : '#b9f6ff', 1, 1.4);
  }

  // The pickup's reward is the last word, so the surge's warning cannot overwrite it.
  if (picked) {
    run.message = `AETHER CORE ${run.cores} / ${CORES}  ·  +${POINTS.core}`;
    run.messageTime = 3.2;
  }
  return { mouse: { x: VIEW.width * 0.8, y: VIEW.height * 0.62 } };
}

function paintMining(game, spot) {
  const { world, run } = game;
  const x = spot.x;
  const y = spot.y;
  // A worked pocket: timber supports, two sunlamps, a plank shelf under the hero.
  for (let i = 0; i < 4; i += 1) {
    if (world.get(x - 4 + i, y - 5) === AIR) world.set(x - 4 + i, y - 5, TIMBER);
  }
  world.set(x - 4, y - 1, TIMBER);
  world.set(x - 4, y - 2, TIMBER);
  world.set(x - 4, y - 3, LAMP);
  world.set(x + 4, y - 1, TIMBER);
  world.set(x + 4, y - 2, TIMBER);
  world.set(x + 4, y - 3, LAMP);
  world.set(x + 3, y + 1, STONE);
  world.set(x + 4, y + 1, STONE);
  // Aim at a glowing ore face within reach.
  let ore = null;
  for (let dy = -2; dy <= 2 && !ore; dy += 1) {
    for (let dx = -3; dx <= 3 && !ore; dx += 1) {
      if (world.get(x + dx, y + dy) === ORE) ore = { x: x + dx, y: y + dy };
    }
  }
  run.mode = MODE_PLAY;
  run.gravity = 1;
  run.skyMix = 0;
  run.time = 71;
  run.gravityTimer = 32;
  run.cores = 2;
  run.health = 4;
  run.score = 1460;
  run.stock = { [TIMBER]: 18, [STONE]: 31, [LAMP]: 6 };
  run.time = 71;
  run.digCell = ore ?? { x: x + 1, y: y };
  run.digProgress = 0.58;
  run.target = { x: (ore ?? { x: x + 1, y }).x, y: (ore ?? { x: x + 1, y }).y, valid: true };
  run.message = 'Lumen vein · hold left click to mine';
  run.messageTime = 2.8;
  run.swing = 0.7;
  run.miningWindup = 0.9;
  for (let i = 0; i < 12; i += 1) game.particles.spark((ore ?? { x }).x + 0.5, (ore ?? { y }).y + 0.5, '#7bffdc', 2, 2.2);
  game.particles.mote(x + 0.2, y - 2);
  game.particles.mote(x + 2.4, y - 3);
  return {
    mouse: {
      x: ((ore ?? { x: x + 1 }).x + 0.55) * TILE - game.camera.x,
      y: (((ore ?? { y }).y) + 0.5) * TILE - game.camera.y,
    },
  };
}

function findCaveSpot(world) {
  let best = null;
  for (let x = 18; x < world.width - 18; x += 1) {
    const top = world.state.surface[x];
    const bottom = world.state.bottom[x];
    for (let y = top + 5; y < bottom - 4; y += 1) {
      if (world.get(x, y) !== AIR || !world.solid(x, y + 1)) continue;
      if (world.get(x, y - 1) !== AIR || world.get(x, y - 2) !== AIR) continue;
      let ores = 0;
      for (let dy = -3; dy <= 3; dy += 1) {
        for (let dx = -5; dx <= 5; dx += 1) if (world.get(x + dx, y + dy) === ORE) ores += 1;
      }
      const score = ores * 4 - Math.abs(x - world.width / 2) * 0.08;
      if (!best || score > best.score) best = { x, y, score, ores };
    }
  }
  return best;
}

function stageMine(game) {
  const spot = findCaveSpot(game.world) ?? { x: Math.floor(game.world.width / 2), y: game.world.state.surface[Math.floor(game.world.width / 2)] + 6 };
  stand(game, spot.x + 0.14, spot.y - PLAYER.height);
  setCamera(game, (spot.x + 0.5) * TILE, (spot.y - 1.5) * TILE);
  return paintMining(game, spot);
}

function stageFlip(game) {
  const { world, run } = game;
  run.mode = MODE_PLAY;
  run.gravity = -1;
  run.skyMix = 1;
  run.gravityTimer = 41.4;
  run.cores = 5;
  run.health = 4;
  run.score = 3510;
  run.time = 133;
  run.flips = 3;
  run.banner = 'GRAVITY INVERTED  ·  FALL UP';
  run.bannerTime = 2.2;
  run.flipFlash = 0.72;
  run.shake = 0.65;
  run.message = 'Aether core 5 / 8  ·  +500';
  run.messageTime = 2.2;
  const island = world.state.skyIslands[2] ?? world.state.skyIslands[0];
  if (!island) return { mouse: { x: 700, y: 380 } };
  const col = island.columns[Math.floor(island.columns.length / 2)] ?? { x: island.x, top: 3, bottom: 8 };
  // A bridge built along the underside, with a lamp at its end: building while upside down.
  const startX = col.x - 6;
  for (let i = 0; i < 7; i += 1) {
    const x = startX + i;
    if (world.get(x, col.bottom + 1) === AIR) world.set(x, col.bottom + 1, TIMBER);
  }
  if (world.get(startX + 7, col.bottom + 1) === AIR) world.set(startX + 7, col.bottom + 1, LAMP);
  if (world.get(col.x + 3, col.bottom + 1) === AIR) world.set(col.x + 3, col.bottom + 1, STONE);
  // The hero is falling up toward the bridge and the core hanging beside it.
  game.player.place(col.x + 1.0, col.bottom + 7.2);
  game.player.body.vy = -9;
  game.player.body.onGround = false;
  game.player.facing = 1;
  setCamera(game, (col.x + 1) * TILE, (col.bottom + 1) * TILE + 100);
  for (let i = 0; i < 18; i += 1) {
    game.particles.spawn(col.x + 1 + (i % 3) * 0.2, col.bottom + 8 + i * 0.45, {
      vx: (i % 2 ? 1 : -1) * 0.4,
      vy: 2.2,
      life: 0.9,
      size: 2 + (i % 3),
      color: i % 3 === 0 ? '#ffe6a8' : '#9df9ff',
      glow: true,
      drag: 0.99,
    });
  }
  return { mouse: { x: VIEW.width * 0.62, y: VIEW.height * 0.34 } };
}

function stageIsland(game) {
  const { world, run } = game;
  const islands = world.state.midIslands;
  let island = islands[Math.floor(islands.length / 2)] ?? islands[0];
  if (!island) return { mouse: { x: 640, y: 360 } };
  const col = island.columns[Math.floor(island.columns.length / 2)] ?? { x: island.x, top: 30, bottom: 36 };
  run.mode = MODE_PLAY;
  run.gravity = 1;
  run.skyMix = 0;
  run.gravityTimer = 12.4;
  run.cores = 6;
  run.health = 3;
  run.score = 4820;
  run.time = 204;
  run.flips = 2;
  run.message = 'Aether core 7 / 8 · one left';
  run.messageTime = 2.4;
  const groundY = col.top;
  // A little shelter and a bridge on the floating island.
  for (let i = -3; i <= 3; i += 1) {
    if (world.get(col.x + i, groundY - 4) === AIR) world.set(col.x + i, groundY - 4, TIMBER);
    if (Math.abs(i) === 3) {
      for (let h = 1; h <= 3; h += 1) {
        if (world.get(col.x + i, groundY - h) === AIR) world.set(col.x + i, groundY - h, STONE);
      }
    }
  }
  world.set(col.x - 2, groundY - 1, LAMP);
  if (world.get(col.x + 2, groundY - 1) === AIR) world.set(col.x + 2, groundY - 1, MOSS);
  // Bridge reaching out to a small stone ledge with a core.
  const bridgeY = groundY - 1;
  for (let i = 1; i <= 11; i += 1) {
    const x = col.x + 4 + i;
    if (world.get(x, bridgeY) === AIR) world.set(x, bridgeY, TIMBER);
    if (i % 4 === 0) {
      if (world.get(x, bridgeY + 1) === AIR) world.set(x, bridgeY + 1, TIMBER);
      if (world.get(x, bridgeY + 2) === AIR) world.set(x, bridgeY + 2, TIMBER);
    }
  }
  for (let dx = 0; dx < 3; dx += 1) for (let dy = 0; dy < 2; dy += 1) {
    if (world.get(col.x + 16 + dx, bridgeY + dy) === AIR) world.set(col.x + 16 + dx, bridgeY + dy, STONE);
  }
  world.set(col.x + 17, bridgeY - 1, CRYSTAL);
  addCoreAt(game, col.x + 17, bridgeY - 2);
  stand(game, col.x - 1, groundY - PLAYER.height);
  game.player.facing = 1;
  setCamera(game, (col.x + 5) * TILE, (groundY - 4) * TILE);
  for (let i = 0; i < 8; i += 1) game.particles.mote(col.x - 6 + i * 2.4, groundY - 6 - (i % 4));
  return { mouse: { x: VIEW.width * 0.7, y: VIEW.height * 0.52 } };
}

/**
 * The win: all eight cores recovered, the last pickup still ringing, the quarry hand standing on
 * the underside of a bridged sky island while the violet sky keeps falling upward. The renderer's
 * victory card carries the 8 of 8 line, the final score, flips, surges survived and the R restart
 * prompt; this scene supplies the real world and light behind it.
 */
function stageWin(game) {
  const { world, run } = game;
  const islands = world.state.midIslands;
  const island = islands[Math.floor(islands.length / 2)] ?? islands[0] ?? null;

  run.mode = MODE_WON;
  run.gravity = -1;
  run.skyMix = 1;
  run.gravityTimer = 18.6;
  run.cores = CORES;
  run.health = 3;
  run.score = 9340;
  run.time = 331;
  run.elapsed = 22;
  run.flips = 7;
  run.dug = 188;
  run.placed = 74;
  run.moteHits = 2;
  run.moteKills = 14;
  run.surgeCount = 9;
  run.surgeHits = 1;
  run.banner = '';
  run.bannerTime = 0;
  run.message = '';
  run.messageTime = 0;
  run.flipFlash = 0;
  run.shake = 0;
  run.reason = '';
  run.digCell = { x: -99, y: -99 };
  run.digProgress = 0;
  run.swing = 0;
  run.target = { x: 0, y: 0, valid: false };
  run.surge = null;
  run.surgeClock = 7.3;
  run.surgeDanger = 0;
  run.motes.length = 0;
  run.moteClock = 30;

  // Every core is in the quarry hand's pouch: no pickup glints left in the world.
  for (const core of world.state.cores) {
    core.taken = true;
    if (world.get(core.x, core.y) === CORE) world.set(core.x, core.y, AIR);
  }
  world.state.cores.length = 0;

  if (!island) return { mouse: { x: VIEW.width * 0.7, y: VIEW.height * 0.8 } };
  const col = island.columns[Math.floor(island.columns.length * 0.5)] ?? { x: island.x, top: island.y, bottom: island.y + 4 };
  const bridgeY = col.bottom + 1;

  // A finished bridge under the island, hung with sunlamps: the last fall upward has a floor.
  for (let i = -7; i <= 11; i += 1) {
    const x = col.x + i;
    if (world.get(x, bridgeY) === AIR) world.set(x, bridgeY, TIMBER);
  }
  for (const dx of [-6, -1, 5, 10]) {
    const x = col.x + dx;
    if (world.get(x, bridgeY + 1) === AIR) world.set(x, bridgeY + 1, LAMP);
  }
  if (world.get(col.x - 7, bridgeY + 1) === AIR) world.set(col.x - 7, bridgeY + 1, STONE);
  if (world.get(col.x + 11, bridgeY + 1) === AIR) world.set(col.x + 11, bridgeY + 1, STONE);

  game.player.place(col.x - 3 + 0.14, bridgeY + 1.001);
  const body = game.player.body;
  body.onGround = true;
  body.vy = 0;
  body.facing = 1;
  body.coyote = 0;

  // Frame the bridge low, so the card sits over the island and the hand stands in the open below it.
  game.camera.x = clamp(col.x * TILE - 240, 0, world.width * TILE - VIEW.width);
  game.camera.y = clamp(bridgeY * TILE - 616, 0, world.height * TILE - VIEW.height);

  // The last pickup's ring, still widening where the core was seized, and warm sparks off the lamps.
  const burst = { x: col.x + 1.5, y: bridgeY - 0.2 };
  game.particles.ring(burst.x, burst.y, '#d9b6ff', 34, 6);
  game.particles.ring(burst.x, burst.y, '#8ff7ff', 22, 3.6);
  game.particles.ring(col.x - 3 + 0.36, bridgeY + 1.4, '#ffe9a8', 14, 2.4);
  for (let i = 0; i < 26; i += 1) {
    game.particles.spark(burst.x, burst.y, i % 3 === 0 ? '#ffe9a8' : '#b9f6ff', 1, 2.2 + (i % 4) * 0.4);
  }
  for (let i = 0; i < 10; i += 1) game.particles.mote(col.x - 8 + i * 2.2, bridgeY + 2.6 - (i % 4) * 0.9);

  return { mouse: { x: VIEW.width * 0.5, y: VIEW.height * 0.82 } };
}

/**
 * Set `game` to the named deterministic scene. Unknown names fall back to the cover.
 * Returns the pointer position to draw an aim highlight from.
 */
export function stageShot(name, game) {
  game.reset(Number.isInteger(game.world.state.seed) ? game.world.state.seed : 7);
  game.particles.clear();
  switch (name) {
    case 'mine':
      return stageMine(game);
    case 'flip':
      return stageFlip(game);
    case 'island':
      return stageIsland(game);
    case 'win':
      return stageWin(game);
    case 'cover':
    default:
      return stageCover(game);
  }
}
