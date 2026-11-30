// The rules of a run: the world, the quarry hand, the 45-second gravity clock, mining and
// building, the eight aether cores, rubble that crushes, and the two ways a run ends. Gravity
// inverts on the clock and again the instant a core is seized, so every pickup is also a fall.
import {
  AIR,
  BASALT,
  BLOCKS,
  CORE,
  CORES,
  CRYSTAL,
  DIRT,
  GRASS,
  GRAVITY_PERIOD,
  HOTBAR,
  LAMP,
  MAX_HEALTH,
  MOSS,
  ORE,
  PLAYER,
  POINTS,
  RUBBLE,
  STEP,
  STONE,
  TILE,
  TIMBER,
  VIEW,
  WORLD,
  CANOPY,
  VINE,
} from './config.js';
import { clamp, createRandom } from './random.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createParticles } from './particles.js';
import { sfx } from './audio.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(seed) {
  const world = createWorld(seed);
  const player = createPlayer(world);
  const particles = createParticles((seed ^ 0x9e3779b9) >>> 0);
  const random = createRandom((seed ^ 0x51ed270b) >>> 0);
  const camera = { x: 0, y: 0 };

  const run = {
    mode: MODE_TITLE,
    time: 0,
    elapsed: 0,
    gravity: 1,
    gravityTimer: GRAVITY_PERIOD,
    cores: 0,
    health: MAX_HEALTH,
    score: 0,
    slot: 0,
    stock: { [TIMBER]: 30, [STONE]: 42, [LAMP]: 9 },
    dug: 0,
    placed: 0,
    flips: 0,
    message: '',
    messageTime: 0,
    banner: '',
    bannerTime: 0,
    flipFlash: 0,
    shake: 0,
    skyMix: 0,
    digCell: { x: -99, y: -99 },
    digProgress: 0,
    swing: 0,
    invuln: 0,
    target: { x: 0, y: 0, valid: false },
    reason: '',
    prevJump: false,
    moteClock: 0,
  };

  function chooseSpawn() {
    const middle = Math.floor(world.width / 2);
    for (let d = 0; d < 40; d += 1) {
      for (const sign of d === 0 ? [0] : [-1, 1]) {
        const x = clamp(middle + sign * d, 2, world.width - 3);
        // Always the main island's crest, never the top of a floating island overhead.
        const top = world.state.surface[x];
        const id = world.get(x, top);
        if ((id === GRASS || id === MOSS) && world.get(x, top - 1) === AIR && world.get(x, top - 2) === AIR) {
          return { x, top };
        }
      }
    }
    return { x: middle, top: world.topAt(middle) };
  }

  function reset(nextSeed = world.state.seed) {
    world.generate(nextSeed);
    const spawn = chooseSpawn();
    player.spawn(spawn.x, spawn.top);
    Object.assign(run, {
      time: 0,
      elapsed: 0,
      gravity: 1,
      gravityTimer: GRAVITY_PERIOD,
      cores: 0,
      health: MAX_HEALTH,
      score: 0,
      slot: 0,
      stock: { [TIMBER]: 30, [STONE]: 42, [LAMP]: 9 },
      dug: 0,
      placed: 0,
      flips: 0,
      message: '',
      messageTime: 0,
      banner: '',
      bannerTime: 0,
      flipFlash: 0,
      shake: 0,
      skyMix: 0,
      digCell: { x: -99, y: -99 },
      digProgress: 0,
      swing: 0,
      invuln: 0,
      reason: '',
      prevJump: false,
      moteClock: 0,
    });
    particles.clear();
    follow(1);
  }

  /** Ease the camera toward the hand, kept inside the world. */
  function follow(rate) {
    const b = player.body;
    const tx = (b.x + PLAYER.width / 2) * TILE - VIEW.width / 2;
    const ty = (b.y + PLAYER.height / 2) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  /** A slow scenic view used behind the title screen. */
  function scenicCamera() {
    const islands = world.state.midIslands;
    const island = islands.length > 0 ? islands[Math.floor(islands.length * 0.6)] : null;
    if (!island) {
      camera.x = (world.width * TILE - VIEW.width) / 2;
      camera.y = 0;
      return;
    }
    // The same wide, airy framing the cover screenshot uses: island edges at the frame, sky for the mark.
    camera.x = clamp(island.x * TILE + 120 - VIEW.width * 0.5, 0, world.width * TILE - VIEW.width);
    camera.y = clamp((island.y - 7) * TILE + 140 - VIEW.height * 0.5, 0, world.height * TILE - VIEW.height);
  }

  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function addScore(points) {
    run.score += points;
  }

  function flipGravity(source) {
    run.gravity *= -1;
    run.gravityTimer = GRAVITY_PERIOD;
    run.flips += 1;
    run.shake = Math.max(run.shake, 1);
    run.flipFlash = 1;
    run.banner = run.gravity < 0 ? 'GRAVITY INVERTED  ·  FALL UP' : 'GRAVITY RESTORED  ·  FALL DOWN';
    run.bannerTime = 2.7;
    player.body.vy = 0;
    player.body.onGround = false;
    particles.flipBurst(player.body.x + PLAYER.width / 2, player.body.y + PLAYER.height / 2);
    if (source === 'timer') sfx.flip();
  }

  function hurt(amount, reason, x, y) {
    if (run.mode !== MODE_PLAY || run.invuln > 0) return;
    run.health -= amount;
    run.invuln = 1.15;
    run.shake = Math.max(run.shake, 0.85);
    particles.spark(x, y, '#ff8a7a', 14, 3.4);
    sfx.hurt();
    if (run.health <= 0) {
      run.health = 0;
      lose(reason);
    }
  }

  function lose(reason) {
    if (run.mode !== MODE_PLAY) return;
    run.mode = MODE_LOST;
    run.reason = reason;
    run.banner = '';
    sfx.lose();
  }

  function win() {
    run.mode = MODE_WON;
    run.banner = '';
    sfx.win();
  }

  function breakCell(cx, cy) {
    const id = world.dig(cx, cy);
    if (id === AIR) return;
    run.dug += 1;
    const wx = cx + 0.5;
    const wy = cy + 0.5;
    const block = BLOCKS[id];
    particles.block(wx, wy, block.accent ?? block.color ?? '#ffffff', 10);
    sfx.breakBlock();
    addScore(POINTS.block);
    if (id === ORE) {
      addScore(POINTS.ore);
      run.stock[LAMP] += 1;
      run.message = 'Lumen vein cracked · +25 · lamp fuel +1';
      run.messageTime = 2.1;
      particles.spark(wx, wy, '#7bffdc', 16, 3.2);
      sfx.ore();
    } else if (id === CRYSTAL) {
      addScore(POINTS.crystal);
      run.stock[STONE] += 1;
      run.message = 'Aether crystal · +15';
      run.messageTime = 1.6;
      particles.spark(wx, wy, '#a9f9ff', 12, 2.8);
      sfx.ore();
    } else if (id === RUBBLE) {
      addScore(POINTS.rubble);
      run.stock[STONE] += 1;
    } else if (id === TIMBER) {
      run.stock[TIMBER] += 1;
    } else if (id === STONE || id === BASALT) {
      run.stock[STONE] += 1;
    } else if (id === CANOPY || id === VINE) {
      addScore(-POINTS.block);
    }
    run.digProgress = 0;
    run.digCell = { x: -99, y: -99 };
  }

  function collectCore(core) {
    const taken = world.collectAt(core.x, core.y);
    if (!taken) return;
    run.cores += 1;
    addScore(POINTS.core);
    run.health = Math.min(MAX_HEALTH, run.health + 1);
    run.message = `AETHER CORE ${run.cores} / ${CORES}  ·  +500`;
    run.messageTime = 2.6;
    particles.ring(core.x + 0.5, core.y + 0.5, '#d9b6ff', 30, 5);
    particles.spark(core.x + 0.5, core.y + 0.5, '#8ff7ff', 18, 3.6);
    sfx.core();
    flipGravity('core');
    if (run.cores >= CORES) win();
  }

  function mine(dt, cell) {
    const id = world.get(cell.x, cell.y);
    if (id === AIR || id === CORE) {
      run.digProgress = 0;
      run.digCell = { x: -99, y: -99 };
      return;
    }
    if (!player.reaches(cell.x, cell.y)) {
      run.digProgress = 0;
      return;
    }
    if (run.digCell.x !== cell.x || run.digCell.y !== cell.y) {
      run.digCell = { x: cell.x, y: cell.y };
      run.digProgress = 0;
    }
    const hardness = BLOCKS[id].hardness;
    if (!Number.isFinite(hardness)) {
      run.digProgress = 0;
      return;
    }
    run.digProgress += dt / hardness;
    run.swing = Math.min(1, run.swing + dt * 7);
    if (random() < dt * 16) {
      particles.block(cell.x + 0.3 + random() * 0.4, cell.y + 0.3 + random() * 0.4, BLOCKS[id].accent ?? BLOCKS[id].color, 1, 0.7);
      sfx.dig();
    }
    if (run.digProgress >= 1) breakCell(cell.x, cell.y);
  }

  function placeAt(cx, cy, id = HOTBAR[run.slot]) {
    if (run.mode !== MODE_PLAY) return false;
    if (run.stock[id] <= 0) {
      run.message = id === LAMP ? 'No sunlamps · crack lumen ore for more' : 'Out of blocks · mine more stone';
      run.messageTime = 1.4;
      sfx.click();
      return false;
    }
    if (!player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.stock[id] -= 1;
    run.placed += 1;
    addScore(POINTS.place);
    run.swing = Math.min(1, run.swing + 0.4);
    particles.spark(cx + 0.5, cy + 0.5, BLOCKS[id].accent ?? '#ffffff', 6, 1.5);
    sfx.place();
    return true;
  }

  function rubbleCrushes(moved) {
    const b = player.body;
    for (const m of moved) {
      if (m.x + 1 > b.x && m.x < b.x + PLAYER.width && m.y + 1 > b.y && m.y < b.y + PLAYER.height) {
        world.set(m.x, m.y, AIR);
        particles.block(m.x + 0.5, m.y + 0.5, BLOCKS[RUBBLE].accent, 12, 1.3);
        hurt(1, 'Crushed by falling rubble', m.x + 0.5, m.y + 0.5);
      }
    }
  }

  /** One fixed step of play. */
  function step(dt, controls) {
    run.elapsed += dt;
    run.skyMix += ((run.gravity < 0 ? 1 : 0) - run.skyMix) * Math.min(1, dt * 2.4);
    particles.update(dt, run.gravity);
    if (run.mode !== MODE_PLAY) return;

    run.time += dt;
    run.gravityTimer -= dt;
    run.shake = Math.max(0, run.shake - dt * 2.2);
    run.flipFlash = Math.max(0, run.flipFlash - dt * 1.6);
    run.messageTime = Math.max(0, run.messageTime - dt);
    run.bannerTime = Math.max(0, run.bannerTime - dt);
    run.invuln = Math.max(0, run.invuln - dt);
    run.swing = Math.max(0, run.swing - dt * 2.4);
    if (run.gravityTimer <= 0) {
      flipGravity('timer');
      run.message = run.gravity < 0 ? 'The sky is the floor now' : 'The ground calls you back';
      run.messageTime = 2.2;
    }

    if (controls.slot >= 0 && controls.slot < HOTBAR.length) run.slot = controls.slot;

    const wasGrounded = player.body.onGround;
    player.update(dt, controls.move, controls.jump, run.gravity);
    if (controls.jump && !run.prevJump && wasGrounded) sfx.jump();
    run.prevJump = controls.jump;

    rubbleCrushes(world.settle(dt, run.gravity));

    for (const core of world.state.cores) {
      if (!core.taken && player.touches(core.x, core.y)) collectCore(core);
    }

    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    run.target = { x: cell.x, y: cell.y, valid: player.reaches(cell.x, cell.y) };
    if (controls.dig) mine(dt, cell);
    else {
      run.digProgress = 0;
      run.digCell = { x: -99, y: -99 };
    }
    if (controls.place) placeAt(cell.x, cell.y);

    run.moteClock += dt;
    if (run.moteClock > 0.22) {
      run.moteClock = 0;
      const mx = camera.x / TILE + random() * (VIEW.width / TILE);
      const my = camera.y / TILE + random() * (VIEW.height / TILE);
      particles.mote(mx, my);
    }

    follow(0.14);
    if (player.body.y < -2.5) lose('Fell up into the endless sky');
    else if (player.body.y > world.height - 1.2) lose('Fell into the void below');
    else if (player.body.x < -2 || player.body.x > world.width + 1.5) lose('Drifted off the edge of everything');
  }

  const blockName = (id) => BLOCKS[id].name;

  reset(seed);
  scenicCamera();
  return {
    world,
    player,
    particles,
    camera,
    run,
    reset,
    follow,
    scenicCamera,
    cellAt,
    step,
    flipGravity,
    breakCell,
    placeAt,
    collectCore,
    hurt,
    blockName,
  };
}
