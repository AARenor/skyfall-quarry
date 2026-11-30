// The rules of a run: the world, the quarry hand, the 45-second gravity clock, mining and
// building, the eight aether cores, rubble that crushes, shade motes that chase the hand, the
// void surge that climbs out of the floor every 30 seconds, and the two ways a run ends. Gravity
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
  MOTE,
  ORE,
  PLAYER,
  POINTS,
  RUBBLE,
  STEP,
  STONE,
  SURGE,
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
    moteClock: MOTE.firstSpawn,
    moteCooldown: 0,
    motes: [],
    moteHits: 0,
    moteKills: 0,
    surge: null,
    surgeClock: 0,
    surgeCount: 0,
    surgeHits: 0,
    surgeDanger: 0,
    coverShowcase: false,
    placedCells: new Set(),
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
      miningWindup: 0,
      reason: '',
      prevJump: false,
      moteClock: MOTE.firstSpawn,
      motes: [],
      moteKills: 0,
      surge: null,
      surgeClock: 0,
      surgeCount: 0,
      coverShowcase: false,
      placedCells: new Set(),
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

  function playerCenter() {
    const b = player.body;
    return { x: b.x + PLAYER.width / 2, y: b.y + PLAYER.height / 2 };
  }

  function addScore(points) {
    run.score += points;
  }

  function flipGravity(source) {
    run.gravity *= -1;
    run.gravityTimer = GRAVITY_PERIOD;
    for (const key of Array.from(run.placedCells)) {
      const x = key % world.width;
      const y = Math.floor(key / world.width);
      if (!HOTBAR.includes(world.get(x, y))) {
        run.placedCells.delete(key);
        continue;
      }
      const supportY = y + (run.gravity > 0 ? 1 : -1);
      const support = world.get(x, supportY);
      if (support === AIR || supportY < 0 || supportY >= world.height) {
        world.set(x, y, RUBBLE);
        run.placedCells.delete(key);
      }
    }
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
    run.placedCells.delete(cy * world.width + cx);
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
    run.miningWindup = Math.max(run.miningWindup, Math.min(1, run.digProgress));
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
    if (!world.place(cx, cy, id)) return false;
    run.placedCells.add(cy * world.width + cx);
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

  // ---- shade motes: drifting hunters the pick can cut out of the air --------------------------

  /** Put one more shade mote into the dark, out of sight unless a scene places it. */
  function spawnMote(x = null, y = null, opts = {}) {
    if (run.motes.length >= MOTE.max) return null;
    const p = playerCenter();
    let mx = x;
    let my = y;
    if (mx === null || my === null) {
      const angle = random() * Math.PI * 2;
      const dist = 10 + random() * 6;
      mx = p.x + Math.cos(angle) * dist;
      my = p.y + Math.sin(angle) * dist;
    }
    mx = clamp(mx, 2, world.width - 2);
    my = clamp(my, 2, world.height - 2);
    const mote = {
      x: mx,
      y: my,
      vx: 0,
      vy: 0,
      hp: opts.hp ?? MOTE.hp,
      phase: opts.phase ?? random() * 6.28,
      born: run.time,
      flash: 0,
    };
    run.motes.push(mote);
    return mote;
  }

  function updateMotes(dt) {
    run.moteClock -= dt;
    if (run.moteClock <= 0) {
      run.moteClock = MOTE.spawnEvery * (0.8 + random() * 0.5);
      if (run.motes.length < MOTE.max) spawnMote();
    }
    const p = playerCenter();
    const b = player.body;
    for (let i = run.motes.length - 1; i >= 0; i -= 1) {
      const m = run.motes[i];
      m.flash = Math.max(0, m.flash - dt * 4);
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      const d = Math.hypot(dx, dy) || 1;
      // A weaving chase: it steers for the lamp, but never in a straight line.
      const weave = Math.sin(run.time * 2.1 + m.phase) * MOTE.weave;
      const tx = (dx / d) * MOTE.speed + (-dy / d) * weave;
      const ty = (dy / d) * MOTE.speed + (dx / d) * weave;
      const k = Math.min(1, dt * MOTE.steer);
      m.vx += (tx - m.vx) * k;
      m.vy += (ty - m.vy) * k;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (random() < dt * 12) {
        particles.spawn(m.x + (random() - 0.5) * 0.6, m.y + (random() - 0.5) * 0.6, {
          vx: (random() - 0.5) * 0.6,
          vy: (random() - 0.5) * 0.6,
          life: 0.45 + random() * 0.6,
          size: 1 + Math.floor(random() * 2),
          color: random() < 0.55 ? '#7b4dff' : '#2a1740',
          glow: true,
          drag: 0.97,
        });
      }
      if (m.y < -8 || m.y > world.height + 8 || m.x < -8 || m.x > world.width + 8) {
        run.motes.splice(i, 1);
        continue;
      }
      // Contact: a mote that catches the hand drinks a heart and bursts.
      if (
        Math.abs(m.x - (b.x + PLAYER.width / 2)) < PLAYER.width / 2 + MOTE.radius &&
        Math.abs(m.y - (b.y + PLAYER.height / 2)) < PLAYER.height / 2 + MOTE.radius
      ) {
        run.motes.splice(i, 1);
        run.moteHits += 1;
        particles.spark(m.x, m.y, '#b88cff', 20, 3.6);
        particles.block(m.x, m.y, '#2a1740', 10, 1.4);
        sfx.moteBite();
        hurt(MOTE.damage, 'A shade mote drank your lamp', m.x, m.y);
      }
    }
  }

  /** Which mote, if any, the pointer is close enough to strike with the pick. */
  function moteAtPointer(px, py) {
    const wx = (px + camera.x) / TILE;
    const wy = (py + camera.y) / TILE;
    const p = playerCenter();
    let best = null;
    let bestD = Infinity;
    for (const m of run.motes) {
      if (Math.hypot(m.x - p.x, m.y - p.y) > PLAYER.reach + 1.4) continue;
      const d = Math.hypot(m.x - wx, m.y - wy);
      if (d > MOTE.strikeRange) continue;
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  /** A swing of the pick: one mote aimed at within reach loses a hit point. */
  function strikeMotes(aimX, aimY) {
    if (run.moteCooldown > 0) return false;
    const p = playerCenter();
    let best = null;
    let bestD = Infinity;
    for (const m of run.motes) {
      if (Math.hypot(m.x - p.x, m.y - p.y) > PLAYER.reach + 1.4) continue;
      const d = Math.hypot(m.x - aimX, m.y - aimY);
      if (d > MOTE.strikeRange) continue;
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    if (!best) return false;
    run.moteCooldown = MOTE.strikeDelay;
    run.swing = 1;
    best.hp -= 1;
    best.flash = 1;
    addScore(POINTS.mote);
    particles.ring(best.x, best.y, '#9a6bff', 10, 2.4);
    particles.spark(best.x, best.y, '#e6d6ff', 12, 3.4);
    sfx.moteHit();
    if (best.hp <= 0) {
      const at = run.motes.indexOf(best);
      if (at >= 0) run.motes.splice(at, 1);
      run.moteKills += 1;
      addScore(POINTS.moteKill);
      particles.ring(best.x, best.y, '#c9a6ff', 22, 4.6);
      particles.block(best.x, best.y, '#2a1740', 16, 1.5);
      run.message = `Shade mote scattered  ·  +${POINTS.mote + POINTS.moteKill}`;
      run.messageTime = 1.8;
      sfx.moteKill();
    }
    return true;
  }

  // ---- the void surge: a slab of nothing that climbs out of the floor every 30 seconds -------

  /** Begin one surge, moving up when the floor is below and down when gravity has turned. */
  function startSurge() {
    if (run.surge) return run.surge;
    const p = playerCenter();
    const dir = run.gravity > 0 ? -1 : 1; // -1 climbs, +1 descends
    const surge = {
      dir,
      x: p.x,
      front: p.y - dir * SURGE.lead,
      age: 0,
      phase: random() * 6.28,
      hits: 0,
    };
    run.surge = surge;
    run.surgeClock = 0;
    run.surgeDanger = 0;
    run.banner = dir < 0 ? 'VOID SURGE  ·  IT CLIMBS' : 'VOID SURGE  ·  IT FALLS';
    run.bannerTime = 2.4;
    run.message = 'The void is moving · leave its column';
    run.messageTime = 3;
    run.shake = Math.max(run.shake, 0.55);
    sfx.surge();
    return surge;
  }

  function finishSurge() {
    if (!run.surge) return;
    run.surge = null;
    run.surgeDanger = 0;
    run.surgeCount += 1;
    addScore(POINTS.surge);
    run.message = `Void surge passed  ·  +${POINTS.surge}`;
    run.messageTime = 2.2;
    run.banner = 'THE VOID FALLS BACK';
    run.bannerTime = 1.8;
    sfx.surgeEnd();
  }

  function updateSurge(dt) {
    run.surgeClock += dt;
    if (!run.surge && run.surgeClock >= SURGE.period) startSurge();
    const surge = run.surge;
    if (!surge) {
      run.surgeDanger = 0;
      return;
    }
    surge.age += dt;
    surge.front += surge.dir * SURGE.speed * dt;
    const p = playerCenter();
    // It tracks the hand sideways, slowly enough that a running quarry hand can slip the column.
    const shift = clamp(p.x - surge.x, -1, 1) * SURGE.track * dt;
    surge.x += shift;
    const back = surge.front + (surge.dir < 0 ? SURGE.depth : -SURGE.depth);
    const lowY = Math.min(surge.front, back);
    const highY = Math.max(surge.front, back);
    const b = player.body;
    const insideX = b.x + PLAYER.width > surge.x - SURGE.width / 2 && b.x < surge.x + SURGE.width / 2;
    const insideY = b.y + PLAYER.height > lowY && b.y < highY;
    if (insideX && insideY) {
      const before = run.health;
      hurt(SURGE.damage, 'The void surge swallowed you', p.x, clamp(p.y, lowY, highY));
      if (run.health < before) {
        surge.hits += 1;
        run.surgeHits += 1;
        for (let i = 0; i < 12; i += 1) {
          particles.spark(p.x + (random() - 0.5) * 1.6, p.y + (random() - 0.5) * 1.2, '#b56bff', 1, 2.8);
        }
      }
    }
    // The meter reads the distance from the hand to the slab, sideways and along the floor.
    const dx = Math.max(0, Math.abs(p.x - surge.x) - SURGE.width / 2);
    const dy = p.y < lowY ? lowY - p.y : p.y > highY ? p.y - highY : 0;
    run.surgeDanger = clamp(1 - Math.hypot(dx, dy) / 16, 0, 1);
    run.shake = Math.max(run.shake, run.surgeDanger * 0.35);
    if (random() < dt * 22) {
      const ex = surge.x - SURGE.width / 2 + random() * SURGE.width;
      particles.spawn(ex, surge.front, {
        vx: (random() - 0.5) * 0.8,
        vy: surge.dir * (0.4 + random() * 1.2),
        life: 0.7 + random() * 0.7,
        size: 1 + Math.floor(random() * 3),
        color: random() < 0.4 ? '#d9b6ff' : '#6a3a9e',
        glow: true,
        drag: 0.98,
      });
    }
    const past = surge.dir < 0 ? back < 0 : back > world.height;
    if (surge.age >= SURGE.duration || past) finishSurge();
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
    run.miningWindup = Math.max(0, run.miningWindup - dt);
    run.moteCooldown = Math.max(0, run.moteCooldown - dt);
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

    updateMotes(dt);
    updateSurge(dt);
    if (run.mode !== MODE_PLAY) return;

    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    run.target = { x: cell.x, y: cell.y, valid: player.reaches(cell.x, cell.y) };
    if (controls.dig) {
      // The pick strikes a mote under the pointer first; otherwise it worries the block there.
      const aimX = (controls.mouse.x + camera.x) / TILE;
      const aimY = (controls.mouse.y + camera.y) / TILE;
      const struck = strikeMotes(aimX, aimY);
      if (!struck) mine(dt, cell);
    } else {
      run.digProgress = 0;
      run.digCell = { x: -99, y: -99 };
    }
    if (controls.place) placeAt(cell.x, cell.y);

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
    spawnMote,
    moteAtPointer,
    startSurge,
    finishSurge,
  };
}
