// The block grid and how a world comes to be: a tapered main island with loam and slate, carved
// caves threaded with glowing lumen ore, mid-sky islands with trees, upside-down islands hanging
// near the ceiling, and eight aether cores waiting in both orientations. Also the plain block
// reads and writes, and the rubble that falls whichever way gravity points.
import {
  AIR,
  BASALT,
  BEDROCK,
  BLOCKS,
  CANOPY,
  CORE,
  CRYSTAL,
  DIRT,
  GRASS,
  LAMP,
  MOSS,
  ORE,
  RUBBLE,
  STONE,
  TIMBER,
  VINE,
  WORLD,
} from './config.js';
import { clamp, createRandom, hash2 } from './random.js';

export function createWorld(seed) {
  const width = WORLD.width;
  const height = WORLD.height;
  const cells = new Uint8Array(width * height);
  const state = {
    surface: new Int16Array(width),
    bottom: new Int16Array(width),
    cores: [],
    midIslands: [],
    skyIslands: [],
    caves: [],
    seed,
    fallClock: 0,
  };

  const index = (x, y) => y * width + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;

  function get(x, y) {
    return inside(x, y) ? cells[index(x, y)] : AIR;
  }

  function set(x, y, id) {
    if (inside(x, y)) cells[index(x, y)] = id;
  }

  function solid(x, y) {
    return BLOCKS[get(x, y)].solid;
  }

  function airNear(x, y) {
    return get(x - 1, y) === AIR || get(x + 1, y) === AIR || get(x, y - 1) === AIR || get(x, y + 1) === AIR;
  }

  /** The first solid cell of column x, or the world floor when the column is empty sky. */
  function topAt(x) {
    for (let y = 0; y < height; y += 1) if (solid(x, y)) return y;
    return height - 1;
  }

  /** The first solid cell of column x below `from` (searching downward). */
  function floorAt(x, from) {
    for (let y = Math.max(0, from); y < height; y += 1) if (solid(x, y)) return y;
    return height;
  }

  /** Depth of a tile below the nearest ground in its column, for cave shading. */
  function depthAt(x, y) {
    return y - state.surface[clamp(x, 0, width - 1)];
  }

  function addCore(x, y) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    if (state.cores.some((c) => Math.abs(c.x - x) < 2 && Math.abs(c.y - y) < 2)) return false;
    set(x, y, CORE);
    state.cores.push({ x, y, taken: false });
    return true;
  }

  function buildFloating(cx, baseY, half, kind, random) {
    const columns = [];
    const thickness = 3 + Math.floor(random() * 2);
    for (let dx = -half; dx <= half; dx += 1) {
      const x = cx + dx;
      if (x < 3 || x >= width - 3) continue;
      const t = Math.abs(dx) / half;
      let top;
      let bottom;
      if (kind === 'sky') {
        top = baseY - Math.round((1 - t * t) * 2 + random() * 0.8);
        bottom = top + 1 + Math.round((1 - t * t) * thickness + random() * 1.6) + (Math.abs(dx) < 2 ? 1 : 0);
        for (let y = top; y < bottom; y += 1) {
          const d = y - top;
          let id = STONE;
          if (d === 0) id = random() < 0.18 ? MOSS : GRASS;
          else if (d < 3) id = DIRT;
          else if (y === bottom - 1) id = BASALT;
          set(x, y, id);
        }
        if (random() < 0.14) set(x, top - 1, CRYSTAL);
      } else {
        top = baseY + Math.round((1 - t) * 1.2);
        bottom = baseY + 2 + Math.round((1 - t * t) * thickness + random() * 1.4);
        for (let y = top; y < bottom; y += 1) {
          let id = STONE;
          if (y === bottom - 1) id = random() < 0.3 ? CRYSTAL : BASALT;
          else if (random() < 0.08) id = CRYSTAL;
          set(x, y, id);
        }
        // Hanging roots and vines under an inverted island sell the ceiling-is-a-floor idea.
        if (random() < 0.42) {
          const len = 1 + Math.floor(random() * 4);
          for (let i = 1; i <= len; i += 1) if (get(x, bottom + i) === AIR) set(x, bottom + i, VINE);
        }
        if (random() < 0.24) set(x, bottom, CRYSTAL);
      }
      columns.push({ x, top, bottom });
    }
    return columns;
  }

  function plantTree(x, groundY, random) {
    const trunk = 3 + Math.floor(random() * 3);
    for (let i = 1; i <= trunk; i += 1) if (get(x, groundY - i) === AIR) set(x, groundY - i, TIMBER);
    const cy = groundY - trunk;
    for (let dy = -2; dy <= 1; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        if (Math.abs(dx) === 2 && dy === 1) continue;
        if (Math.abs(dx) + Math.abs(dy) > 3 && hash2(x + dx, cy + dy) < 0.45) continue;
        if (get(x + dx, cy + dy) === AIR) set(x + dx, cy + dy, CANOPY);
      }
    }
  }

  function generate(nextSeed = seed) {
    const random = createRandom(nextSeed);
    cells.fill(AIR);
    state.cores.length = 0;
    state.midIslands.length = 0;
    state.skyIslands.length = 0;
    state.caves.length = 0;
    state.fallClock = 0;
    state.seed = nextSeed;

    // ---- the main island: a rolling crest over a deep slate keel, tapered to sky at both ends.
    let ground = WORLD.base;
    for (let x = 0; x < width; x += 1) {
      ground += Math.round((random() - 0.5) * 2.4 + (WORLD.base - ground) * 0.11);
      ground = clamp(ground, WORLD.base - 4, WORLD.base + 4);
      let top = ground;
      let thickness = 17 + Math.round(random() * 4);
      const edge = Math.min(x, width - 1 - x);
      if (edge < 15) {
        top += Math.round((15 - edge) * 1.25);
        thickness -= Math.round((15 - edge) * 1.75);
      }
      const bottom = top + Math.max(0, thickness);
      state.surface[x] = top;
      state.bottom[x] = bottom;
      if (bottom <= top) continue;
      for (let y = top; y < bottom; y += 1) {
        const d = y - top;
        let id = STONE;
        if (d === 0) id = random() < 0.14 ? MOSS : GRASS;
        else if (d < 4) id = DIRT;
        else if (y > bottom - 4) id = BASALT;
        else if (random() < 0.035) id = BASALT;
        set(x, y, id);
      }
    }

    // ---- caves: round chambers and wandering side passages, several opened to the sky.
    for (let i = 0; i < 11; i += 1) {
      const cx = 14 + Math.floor(random() * (width - 28));
      const top = state.surface[cx];
      const bottom = state.bottom[cx];
      if (bottom - top < 10) continue;
      const cy = top + 5 + Math.floor(random() * Math.max(1, bottom - top - 9));
      const rx = 3 + Math.floor(random() * 6);
      const ry = 2 + Math.floor(random() * 3);
      for (let dy = -ry; dy <= ry; dy += 1) {
        for (let dx = -rx; dx <= rx; dx += 1) {
          const x = cx + dx;
          const y = cy + dy;
          if (x < 1 || x >= width - 1) continue;
          if (y <= state.surface[x] + 1 || y >= state.bottom[x] - 1) continue;
          const d = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
          if (d <= 0.72 + random() * 0.42) set(x, y, AIR);
        }
      }
      state.caves.push({ x: cx, y: cy, rx, ry });
    }
    // A couple of open shafts so caves read from the surface and the sky can be seen from below.
    for (let i = 0; i < 2 && i < state.caves.length; i += 1) {
      const cave = state.caves[i * 3 % state.caves.length];
      const x = cave.x;
      for (let y = state.surface[x] + 1; y < cave.y; y += 1) {
        set(x, y, AIR);
        if (random() < 0.5) set(x + 1, y, AIR);
      }
    }

    // ---- lumen ore: clusters on cave walls and in the deep slate.
    let orePlaced = 0;
    for (let i = 0; i < 46 && orePlaced < 120; i += 1) {
      const x = 6 + Math.floor(random() * (width - 12));
      const top = state.surface[x];
      const bottom = state.bottom[x];
      if (bottom - top < 8) continue;
      const y = top + 3 + Math.floor(random() * (bottom - top - 5));
      let px = x;
      let py = y;
      for (let n = 0; n < 4; n += 1) {
        if (get(px, py) === STONE || get(px, py) === BASALT) {
          if (airNear(px, py) || random() < 0.45) {
            set(px, py, ORE);
            orePlaced += 1;
          }
        }
        px += Math.floor(random() * 3) - 1;
        py += Math.floor(random() * 3) - 1;
        if (px < 2 || px >= width - 2) break;
      }
    }

    // ---- rubble pockets: the ceiling's loose teeth, and the crush hazard.
    for (let i = 0; i < 22; i += 1) {
      const x = 10 + Math.floor(random() * (width - 20));
      const top = state.surface[x];
      if (state.bottom[x] - top < 8) continue;
      const y = top + 2 + Math.floor(random() * 5);
      for (let dy = 0; dy < 2; dy += 1) {
        for (let dx = 0; dx < 2; dx += 1) {
          if (get(x + dx, y + dy) === STONE || get(x + dx, y + dy) === DIRT || get(x + dx, y + dy) === BASALT) set(x + dx, y + dy, RUBBLE);
        }
      }
    }

    // ---- mid-sky islands, some with little trees and crystal spires.
    const skyCount = 7;
    for (let i = 0; i < skyCount; i += 1) {
      const cx = 16 + Math.floor(((i + 0.5) / skyCount) * (width - 32) + (random() - 0.5) * 9);
      const baseY = 23 + Math.floor(random() * 13);
      const half = 4 + Math.floor(random() * 4);
      const columns = buildFloating(cx, baseY, half, 'sky', random);
      state.midIslands.push({ x: cx, y: baseY, half, columns });
      if (columns.length > 0 && random() < 0.6) {
        const c = columns[Math.floor(columns.length / 2)];
        plantTree(c.x, c.top, random);
      }
    }

    // ---- inverted islands hugging the ceiling: their undersides are the upside-down floor.
    const ceilingCount = 6;
    for (let i = 0; i < ceilingCount; i += 1) {
      const cx = 18 + Math.floor(((i + 0.5) / ceilingCount) * (width - 36) + (random() - 0.5) * 8);
      const anchor = 2 + Math.floor(random() * 3);
      const half = 4 + Math.floor(random() * 4);
      const columns = buildFloating(cx, anchor, half, 'skyline', random);
      state.skyIslands.push({ x: cx, y: anchor, half, columns });
    }

    // ---- eight aether cores: four on inverted islands, three on mid islands, one in a cave.
    const skyPicks = state.skyIslands.filter((island) => island.columns.length > 2).slice(0, 4);
    const midPicks = state.midIslands.filter((island) => island.columns.length > 2).slice(0, 3);
    for (const island of skyPicks) {
      const col = island.columns[Math.floor(island.columns.length / 2)];
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const x = col.x + Math.floor(random() * 3) - 1;
        const y = col.bottom + 1 + attempt;
        if (addCore(x, y)) break;
      }
    }
    for (const island of midPicks) {
      const col = island.columns[Math.floor(island.columns.length / 2)];
      // Hung beneath the island, so the fall upward is the way to reach it.
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const x = col.x + Math.floor(random() * 3) - 1;
        const y = col.bottom + 1 + attempt;
        if (addCore(x, y)) break;
      }
    }
    // The cave core, on a little crystal pedestal if a good ledge can be found.
    let caveCore = false;
    for (let i = 0; i < state.caves.length && !caveCore; i += 1) {
      const cave = state.caves[(i * 5 + 2) % state.caves.length];
      for (let attempt = 0; attempt < 40 && !caveCore; attempt += 1) {
        const x = cave.x + Math.floor(random() * (cave.rx * 2 + 1)) - cave.rx;
        const y = cave.y + Math.floor(random() * 5) - 2;
        if (get(x, y) === AIR && solid(x, y + 1)) {
          set(x, y + 1, CRYSTAL);
          caveCore = addCore(x, y);
        }
      }
    }
    // Safety net: any missing cores go on reachable ledges near the middle of the map.
    const fallback = [
      [Math.floor(width * 0.35), 0],
      [Math.floor(width * 0.5), 0],
      [Math.floor(width * 0.65), 0],
    ];
    for (const [fx] of fallback) {
      if (state.cores.length >= 8) break;
      for (let y = 1; y < height - 1 && state.cores.length < 8; y += 1) {
        if (get(fx, y) === AIR && solid(fx, y + 1)) addCore(fx, y);
      }
    }
    while (state.cores.length < 8) {
      const x = 20 + state.cores.length * 11;
      addCore(x, state.surface[x] - 2);
      if (state.cores.length < 8) addCore(x + 1, state.surface[x] - 2);
      if (state.cores.length < 8) break;
    }

    // ---- a few lamps and timber already in the world give the eye a warm anchor.
    for (let i = 0; i < 7; i += 1) {
      const x = 12 + Math.floor(random() * (width - 24));
      const top = state.surface[x];
      if (top < height - 6 && get(x, top - 1) === AIR) set(x, top - 1, LAMP);
    }
    for (let x = 0; x < width; x += 1) if (state.bottom[x] > state.surface[x] + 2) set(x, state.bottom[x] - 1, BEDROCK);
  }

  /** Dig the cell; returns the block that was there, or AIR when nothing could be dug. */
  function dig(x, y) {
    const id = get(x, y);
    if (!inside(x, y) || id === AIR || id === BEDROCK || id === CORE) return AIR;
    set(x, y, AIR);
    return id;
  }

  /** Place a block in an empty cell; false when the cell is taken. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    return true;
  }

  function collectAt(x, y) {
    const core = state.cores.find((c) => !c.taken && c.x === x && c.y === y);
    if (!core) return null;
    core.taken = true;
    set(x, y, AIR);
    return core;
  }

  /**
   * Rubble falls one tile at a time in the current gravity direction. Returns the cells it moved
   * into and the cells it fell out of, so the game can hurt a player in the way.
   */
  function settle(dt, gravity) {
    if (state.fallClock > 0) state.fallClock += dt;
    else state.fallClock = dt;
    if (state.fallClock < 0.085) return [];
    state.fallClock -= 0.085;
    const moved = [];
    if (gravity > 0) {
      for (let y = height - 2; y >= 0; y -= 1) {
        for (let x = 0; x < width; x += 1) {
          if (get(x, y) !== RUBBLE) continue;
          if (get(x, y + 1) === AIR) {
            set(x, y, AIR);
            set(x, y + 1, RUBBLE);
            moved.push({ x, y: y + 1, fromY: y });
          } else if (y + 1 >= height) {
            set(x, y, AIR);
          }
        }
      }
    } else {
      for (let y = 1; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          if (get(x, y) !== RUBBLE) continue;
          if (get(x, y - 1) === AIR) {
            set(x, y, AIR);
            set(x, y - 1, RUBBLE);
            moved.push({ x, y: y - 1, fromY: y });
          } else if (y - 1 < 0) {
            set(x, y, AIR);
          }
        }
      }
    }
    return moved;
  }

  generate(seed);
  return {
    width,
    height,
    state,
    get,
    set,
    solid,
    inside,
    topAt,
    floorAt,
    depthAt,
    dig,
    place,
    collectAt,
    settle,
    generate,
  };
}
