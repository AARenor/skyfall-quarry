// Everything the eye sees: the parallax dusk sky and its distant islands, procedurally textured
// blocks, upside-down islands, crystals, the pixel quarry hand, particles, lights and the full HUD,
// plus the title, pause, win and loss cards. No image files: every mark is drawn here.
import {
  AIR,
  BASALT,
  BLOCKS,
  BEDROCK,
  CANOPY,
  CORE,
  CORES,
  CRYSTAL,
  DIRT,
  GRASS,
  LAMP,
  MAX_HEALTH,
  MOSS,
  ORE,
  PLAYER,
  POINTS,
  RUBBLE,
  STONE,
  SURGE,
  TIMBER,
  TILE,
  VIEW,
  VINE,
} from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { createRandom, hash2 } from './random.js';

const LOGO_FONT = "900 104px 'Arial Black', Impact, 'DejaVu Sans Mono', monospace";
const UI_FONT = "'DejaVu Sans Mono', 'Courier New', monospace";
const SERIF = "Georgia, 'Times New Roman', serif";

function mixHex(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function fmt(n) {
  return Math.floor(n).toLocaleString('en-US');
}

function timeText(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;

  const stars = [];
  const distant = [];
  const clouds = [];
  const skyRandom = createRandom(0xa37f19);
  for (let i = 0; i < 190; i += 1) stars.push({ x: skyRandom() * 1900, y: skyRandom() * 900, s: 1 + Math.floor(skyRandom() * 3), p: skyRandom() * 6.28, warm: skyRandom() < 0.2 });
  for (let i = 0; i < 7; i += 1) distant.push({ x: skyRandom() * 2400, y: 180 + skyRandom() * 470, w: 80 + skyRandom() * 170, layer: i % 3 });
  for (let i = 0; i < 9; i += 1) clouds.push({ x: skyRandom() * 2200, y: 70 + skyRandom() * 360, s: 0.6 + skyRandom() * 1.4, p: skyRandom() * 6.28 });

  const glowCache = new Map();
  function glowSprite(color, radius) {
    const key = `${color}:${radius}`;
    let sprite = glowCache.get(key);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = radius * 2;
      sprite.height = radius * 2;
      const c = sprite.getContext('2d');
      const grad = c.createRadialGradient(radius, radius, 2, radius, radius, radius);
      grad.addColorStop(0, color);
      grad.addColorStop(0.28, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 0.42;
      c.fillStyle = grad;
      c.fillRect(0, 0, radius * 2, radius * 2);
      glowCache.set(key, sprite);
    }
    return sprite;
  }

  function drawGlow(cam, wx, wy, color, radius, alpha = 1) {
    const sprite = glowSprite(color, radius);
    const sx = wx * TILE - cam.x - radius;
    const sy = wy * TILE - cam.y - radius;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = alpha;
    g.drawImage(sprite, sx, sy);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  function pixelDisc(cx, cy, r, color, step = 8) {
    g.fillStyle = color;
    for (let y = -r; y < r; y += step) {
      const half = Math.sqrt(Math.max(0, r * r - y * y));
      g.fillRect(Math.round(cx - half), Math.round(cy + y), Math.round(half * 2), step);
    }
  }

  function drawSky(game, cam) {
    const mix = game.run.skyMix;
    const grad = g.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, mixHex('#111a3e', '#260d3d', mix));
    grad.addColorStop(0.3, mixHex('#2b3a72', '#4b1a57', mix));
    grad.addColorStop(0.56, mixHex('#6d6aa8', '#943358', mix));
    grad.addColorStop(0.74, mixHex('#e89478', '#e3776b', mix));
    grad.addColorStop(1, mixHex('#12223d', '#1a0a2c', mix));
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    // Stars, wrapped by a slow parallax drift.
    for (const s of stars) {
      const x = ((s.x - cam.x * 0.055) % 1900 + 1900) % 1900 - 250;
      const y = ((s.y - cam.y * 0.03) % 900 + 900) % 900 - 40;
      if (x < -6 || x > VIEW.width + 6 || y < -6 || y > VIEW.height + 6) continue;
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(game.run.elapsed * 1.6 + s.p));
      g.globalAlpha = twinkle * (0.55 + mix * 0.4);
      g.fillStyle = s.warm ? '#ffe8b0' : '#dff7ff';
      g.fillRect(Math.round(x), Math.round(y), s.s, s.s);
      if (s.s > 2) {
        g.globalAlpha *= 0.5;
        g.fillRect(Math.round(x) - 2, Math.round(y) + 1, 6, 1);
        g.fillRect(Math.round(x) + 1, Math.round(y) - 2, 1, 6);
      }
    }
    g.globalAlpha = 1;

    // An aurora of ribbons, stronger when gravity has turned.
    g.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 3; band += 1) {
      g.beginPath();
      const baseY = 150 + band * 44 + Math.sin(game.run.elapsed * 0.25 + band) * 18;
      g.moveTo(-60, baseY);
      for (let x = -60; x <= VIEW.width + 60; x += 40) {
        g.lineTo(x, baseY + Math.sin(x * 0.004 + game.run.elapsed * 0.5 + band * 1.7) * 22 + Math.sin(x * 0.011 - game.run.elapsed * 0.32) * 9);
      }
      g.strokeStyle = band === 1 ? `rgba(255,142,190,${0.05 + mix * 0.08})` : `rgba(120,255,220,${0.045 + mix * 0.06})`;
      g.lineWidth = 26 + band * 16;
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';

    // A pitted sun (or a cold moon after the flip).
    const sunX = VIEW.width * 0.79 - cam.x * 0.018;
    const sunY = 142 - cam.y * 0.02;
    for (let ring = 3; ring >= 1; ring -= 1) {
      g.globalAlpha = 0.045 + ring * 0.018;
      pixelDisc(sunX, sunY, 52 + ring * 16, mix > 0.5 ? '#ffb0c8' : '#ffd98a', 12);
    }
    g.globalAlpha = 1;
    pixelDisc(sunX, sunY, 54, mixHex('#ffda8f', '#f2c2e2', mix), 6);
    pixelDisc(sunX - 18, sunY - 16, 22, mixHex('#fff0bf', '#ffe9fb', mix), 6);
    g.globalAlpha = 0.13;
    g.fillStyle = mixHex('#ff9d6a', '#b56bff', mix);
    g.fillRect(sunX - 44, sunY + 6, 88, 5);
    g.fillRect(sunX - 30, sunY + 18, 60, 4);
    g.globalAlpha = 1;

    // Clouds.
    for (const c of clouds) {
      const x = ((c.x - cam.x * 0.22) % 2200 + 2200) % 2200 - 280;
      const y = c.y - cam.y * 0.07 + Math.sin(game.run.elapsed * 0.22 + c.p) * 4;
      if (x < -260 || x > VIEW.width + 260) continue;
      g.globalAlpha = 0.12 + mix * 0.04;
      g.fillStyle = mixHex('#cbd9ff', '#ffb7d2', mix);
      const s = c.s;
      g.fillRect(x, y, 130 * s, 12 * s);
      g.fillRect(x + 22 * s, y - 10 * s, 66 * s, 12 * s);
      g.fillRect(x + 52 * s, y - 18 * s, 38 * s, 10 * s);
      g.fillRect(x + 12 * s, y + 11 * s, 96 * s, 7 * s);
    }
    g.globalAlpha = 1;

    // Distant floating islands, three depths.
    const tints = ['#3d4a7d', '#4d4a86', '#62518d'];
    for (const d of distant) {
      const x = ((d.x - cam.x * (0.08 + d.layer * 0.035)) % 2400 + 2400) % 2400 - 400;
      const y = d.y - cam.y * (0.045 + d.layer * 0.02);
      if (x < -260 || x > VIEW.width + 260) continue;
      g.globalAlpha = 0.22 + d.layer * 0.1;
      drawSilhouette(x, y, d.w, tints[d.layer]);
      g.globalAlpha = 0.1;
      g.fillStyle = '#11162e';
      g.fillRect(x - d.w * 0.4, y + 22, d.w * 0.8, 3);
    }
    g.globalAlpha = 1;
  }

  function drawSilhouette(x, y, w, color) {
    g.fillStyle = color;
    const layers = 5;
    for (let i = 0; i < layers; i += 1) {
      const inset = (i / layers) * w * 0.26;
      const h = (1 - i / layers) * 26;
      g.fillRect(Math.round(x - w / 2 + inset), Math.round(y + i * 7 - h), Math.round(w - inset * 2), 8);
    }
    g.fillRect(Math.round(x - w * 0.09), Math.round(y + 34), 3, 14);
    g.fillRect(Math.round(x + w * 0.11), Math.round(y + 34), 3, 9);
  }

  /** The unlit rock behind cave mouths, so an underground air cell reads as darkness, not sky. */
  function drawCaveBackdrop(game, cam) {
    const { world } = game;
    const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const x1 = Math.min(world.width - 1, Math.ceil((cam.x + VIEW.width) / TILE) + 1);
    for (let x = x0; x <= x1; x += 1) {
      const top = world.state.surface[x];
      const bottom = world.state.bottom[x];
      if (bottom <= top) continue;
      const sx = Math.round(x * TILE - cam.x);
      const sy = Math.round(top * TILE - cam.y);
      const h = Math.round((bottom - top) * TILE);
      if (sy > VIEW.height || sy + h < 0) continue;
      g.fillStyle = '#080a13';
      g.fillRect(sx, sy, TILE + 1, h);
      g.fillStyle = 'rgba(40,58,78,0.18)';
      for (let y = top + 2; y < bottom; y += 4) g.fillRect(sx, Math.round(y * TILE - cam.y), TILE, 2);
    }
  }

  function blockBase(x, y, id, sx, sy, time) {
    const def = BLOCKS[id];
    const r = hash2(x, y);
    const d = hash2(x + 31, y - 17);
    switch (id) {
      case GRASS:
      case MOSS: {
        g.fillStyle = DIRT === id ? '#7d5235' : '#6c4830';
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = id === MOSS ? '#3e7441' : '#70452e';
        g.fillRect(sx, sy + 13, TILE, TILE - 13);
        g.fillStyle = def.color;
        g.fillRect(sx, sy, TILE, 11);
        g.fillStyle = def.accent;
        g.fillRect(sx, sy, TILE, 3);
        for (let i = 0; i < 4; i += 1) {
          const px = sx + Math.floor(hash2(x * 3 + i, y) * 30);
          g.fillStyle = i % 2 ? def.accent : def.color;
          g.fillRect(px, sy + 11, 2, 3 + Math.floor(hash2(x, y + i) * 4));
        }
        if (r > 0.82) {
          g.fillStyle = r > 0.93 ? '#f3d96f' : '#e9f3ff';
          g.fillRect(sx + 7 + Math.floor(d * 16), sy + 3, 3, 3);
          g.fillStyle = '#3f6d3c';
          g.fillRect(sx + 8 + Math.floor(d * 16), sy + 6, 1, 3);
        }
        g.fillStyle = 'rgba(30,20,12,0.28)';
        g.fillRect(sx + 4, sy + 20, 5, 3);
        g.fillRect(sx + 21, sy + 25, 4, 2);
        break;
      }
      case DIRT: {
        g.fillStyle = def.color;
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = '#6b432c';
        g.fillRect(sx + 2, sy + 21, 7, 4);
        g.fillRect(sx + 19, sy + 9, 5, 3);
        g.fillStyle = def.accent;
        g.fillRect(sx + 13, sy + 15, 4, 3);
        g.fillRect(sx + 23, sy + 26, 3, 2);
        g.fillStyle = '#a97850';
        if (r > 0.5) g.fillRect(sx + 8, sy + 5, 3, 2);
        if (d > 0.6) g.fillRect(sx + 25, sy + 18, 2, 2);
        break;
      }
      case STONE: {
        g.fillStyle = def.color;
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = '#4a5468';
        g.fillRect(sx, sy + 24, TILE, 8);
        g.fillStyle = def.accent;
        g.fillRect(sx + 3, sy + 4, 7, 3);
        g.fillRect(sx + 20, sy + 2, 5, 2);
        g.fillStyle = '#3d4658';
        const cx = sx + 6 + Math.floor(r * 18);
        g.fillRect(cx, sy + 9, 2, 8);
        g.fillRect(cx + 2, sy + 15, 5, 2);
        g.fillRect(sx + 7 + Math.floor(d * 15), sy + 22, 2, 6);
        if (r > 0.7) {
          g.fillStyle = '#8e9ab2';
          g.fillRect(sx + 24, sy + 9, 3, 3);
        }
        break;
      }
      case BASALT: {
        g.fillStyle = def.color;
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = '#242838';
        for (let i = 0; i < 4; i += 1) g.fillRect(sx + 3 + i * 8, sy + Math.floor(hash2(x + i, y) * 18), 3, 14);
        g.fillStyle = def.accent;
        g.fillRect(sx + 6 + Math.floor(r * 18), sy + 5, 2, 5);
        g.fillRect(sx + 3, sy + 26, TILE - 6, 2);
        if (d > 0.78) {
          g.fillStyle = '#8b6ad1';
          g.fillRect(sx + 22, sy + 19, 3, 3);
        }
        break;
      }
      case ORE: {
        g.fillStyle = '#4b5364';
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = '#3b4354';
        g.fillRect(sx + 2, sy + 23, 12, 6);
        const clusters = 3 + (r > 0.55 ? 1 : 0);
        for (let i = 0; i < clusters; i += 1) {
          const cx = sx + 6 + Math.floor(hash2(x + i, y + 4) * 21);
          const cy = sy + 6 + Math.floor(hash2(x - i, y + 9) * 19);
          g.fillStyle = '#1f7069';
          g.fillRect(cx - 3, cy - 1, 7, 6);
          g.fillStyle = def.accent;
          g.fillRect(cx - 2, cy - 4, 4, 8);
          g.fillRect(cx - 5, cy - 1, 10, 3);
          g.fillStyle = '#eafffb';
          g.fillRect(cx, cy - 2, 2, 2);
        }
        g.fillStyle = 'rgba(10,20,24,0.3)';
        g.fillRect(sx, sy + 29, TILE, 3);
        break;
      }
      case RUBBLE: {
        g.fillStyle = def.color;
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = '#5d5245';
        g.fillRect(sx + 1, sy + 20, 30, 12);
        for (let i = 0; i < 6; i += 1) {
          const px = sx + 3 + Math.floor(hash2(x + i * 2, y) * 25);
          const py = sy + 3 + Math.floor(hash2(x, y + i * 3) * 25);
          g.fillStyle = i % 2 ? def.accent : '#655a4c';
          g.fillRect(px, py, 4 + (i % 2) * 2, 3 + (i % 3));
        }
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(sx + 6, sy + 27, 9, 2);
        break;
      }
      case TIMBER: {
        g.fillStyle = def.color;
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = '#8b5a35';
        for (let i = 0; i < 3; i += 1) g.fillRect(sx + 7 + i * 9, sy + 2, 2, 28);
        g.fillStyle = def.accent;
        g.fillRect(sx, sy + 2, TILE, 2);
        g.fillRect(sx, sy + 29, TILE, 2);
        g.fillStyle = '#6b4128';
        g.fillRect(sx, sy + 15, TILE, 2);
        g.fillStyle = '#d8c09a';
        g.fillRect(sx + 4, sy + 7, 2, 2);
        g.fillRect(sx + 24, sy + 23, 2, 2);
        break;
      }
      case LAMP: {
        g.fillStyle = '#3a3444';
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = '#5d5266';
        g.fillRect(sx + 2, sy + 2, 28, 4);
        g.fillRect(sx + 2, sy + 26, 28, 4);
        g.fillRect(sx + 2, sy + 6, 4, 20);
        g.fillRect(sx + 26, sy + 6, 4, 20);
        const flick = 0.72 + 0.28 * Math.sin(time * 7 + x * 1.7 + y);
        g.fillStyle = '#b9832e';
        g.fillRect(sx + 7, sy + 8, 18, 16);
        g.fillStyle = '#ffcf6a';
        g.fillRect(sx + 9, sy + 10, 14, 12);
        g.globalAlpha = flick;
        g.fillStyle = '#fff3c4';
        g.fillRect(sx + 12, sy + 12, 8, 8);
        g.fillRect(sx + 14, sy + 8, 4, 16);
        g.globalAlpha = 1;
        break;
      }
      case CRYSTAL: {
        g.fillStyle = '#4c3a7b';
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = '#3b2e61';
        g.fillRect(sx + 2, sy + 22, 28, 8);
        g.fillStyle = def.accent;
        g.fillRect(sx + 11, sy + 4, 4, 22);
        g.fillRect(sx + 7, sy + 9, 12, 12);
        g.fillStyle = '#d7c7ff';
        g.fillRect(sx + 13, sy + 7, 3, 7);
        g.fillStyle = '#6e4fbd';
        g.fillRect(sx + 5, sy + 15, 5, 8);
        g.fillRect(sx + 21, sy + 7, 4, 9);
        g.fillStyle = '#ffffff';
        g.fillRect(sx + 12, sy + 10, 2, 2);
        break;
      }
      case BEDROCK: {
        g.fillStyle = def.color;
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = def.accent;
        g.fillRect(sx + 5, sy + 7, 4, 3);
        g.fillRect(sx + 21, sy + 19, 5, 3);
        g.fillRect(sx + 12, sy + 26, 3, 2);
        g.fillStyle = '#0c0e15';
        g.fillRect(sx + 8, sy + 14, 8, 2);
        break;
      }
      case CANOPY: {
        g.fillStyle = def.color;
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = '#2b6440';
        g.fillRect(sx + 3, sy + 20, 8, 9);
        g.fillRect(sx + 19, sy + 12, 9, 8);
        g.fillStyle = def.accent;
        g.fillRect(sx + 5, sy + 5, 9, 8);
        g.fillRect(sx + 19, sy + 21, 7, 6);
        g.fillStyle = '#82c483';
        if (r > 0.6) g.fillRect(sx + 12, sy + 3, 3, 3);
        if (d > 0.7) g.fillRect(sx + 24, sy + 8, 3, 3);
        break;
      }
      case VINE: {
        for (let i = 0; i < 3; i += 1) {
          const px = sx + 4 + i * 10 + Math.floor(hash2(x + i, y) * 3);
          g.fillStyle = i === 1 ? '#79c184' : '#4f9a63';
          g.fillRect(px, sy, 3, TILE);
          g.fillRect(px - 2, sy + 6 + i * 4, 5, 3);
          g.fillRect(px + 2, sy + 17 + i * 3, 4, 2);
        }
        break;
      }
      default:
        break;
    }
  }

  function drawTiles(game, cam, time) {
    const { world, run } = game;
    const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const x1 = Math.min(world.width - 1, Math.ceil((cam.x + VIEW.width) / TILE) + 1);
    const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const y1 = Math.min(world.height - 1, Math.ceil((cam.y + VIEW.height) / TILE) + 1);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR || id === CORE) continue;
        const sx = Math.round(x * TILE - cam.x);
        const sy = Math.round(y * TILE - cam.y);
        blockBase(x, y, id, sx, sy, time);
        // Cave depth darkens the face before its bevel, so the edges stay crisp in the dark.
        const depth = world.depthAt(x, y);
        if (depth > 0) {
          g.fillStyle = `rgba(4,6,15,${Math.min(0.4, depth * 0.016)})`;
          g.fillRect(sx, sy, TILE, TILE);
        }
        if (id !== VINE) {
          // A voxel bevel: the sky-facing top catches the light, the far side and the underside
          // fall into shadow. On a thumbnail, a field of these still reads as carved blocks.
          if (!world.solid(x, y - 1)) {
            g.fillStyle = 'rgba(255,246,214,0.26)';
            g.fillRect(sx, sy, TILE, 3);
            g.fillStyle = 'rgba(255,255,255,0.1)';
            g.fillRect(sx, sy + 3, TILE, 1);
          }
          if (!world.solid(x - 1, y)) {
            g.fillStyle = 'rgba(255,246,214,0.08)';
            g.fillRect(sx, sy, 2, TILE);
          }
          if (!world.solid(x + 1, y)) {
            g.fillStyle = 'rgba(4,6,14,0.44)';
            g.fillRect(sx + TILE - 3, sy, 3, TILE);
          }
          if (!world.solid(x, y + 1)) {
            g.fillStyle = 'rgba(4,6,14,0.42)';
            g.fillRect(sx, sy + TILE - 3, TILE, 3);
          }
        }
        if (run.mode === MODE_PLAY && run.digCell.x === x && run.digCell.y === y && run.digProgress > 0.04) {
          drawCracks(sx, sy, run.digProgress);
        }
      }
    }
  }

  function drawCracks(sx, sy, progress) {
    const p = Math.min(1, progress);
    g.strokeStyle = `rgba(10,12,18,${0.4 + p * 0.35})`;
    g.lineWidth = 2;
    g.beginPath();
    const branches = 2 + Math.floor(p * 4);
    for (let i = 0; i < branches; i += 1) {
      const a = (i / branches) * Math.PI * 2 + 0.4;
      const len = 4 + p * (7 + (i % 3) * 3);
      g.moveTo(sx + 16, sy + 16);
      g.lineTo(sx + 16 + Math.cos(a) * len, sy + 16 + Math.sin(a) * len);
      if (p > 0.45) g.lineTo(sx + 16 + Math.cos(a + 0.3) * len * 1.4, sy + 16 + Math.sin(a + 0.3) * len * 1.4);
    }
    g.stroke();
  }

  function drawLights(game, cam, time) {
    const { world, run } = game;
    const x0 = Math.max(0, Math.floor(cam.x / TILE) - 2);
    const x1 = Math.min(world.width - 1, Math.ceil((cam.x + VIEW.width) / TILE) + 2);
    const y0 = Math.max(0, Math.floor(cam.y / TILE) - 2);
    const y1 = Math.min(world.height - 1, Math.ceil((cam.y + VIEW.height) / TILE) + 2);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === ORE) drawGlow(cam, x + 0.5, y + 0.5, 'rgba(96,255,220,0.5)', 72, 0.52 + 0.1 * Math.sin(time * 2 + x));
        else if (id === CRYSTAL) drawGlow(cam, x + 0.5, y + 0.5, 'rgba(150,130,255,0.5)', 64, 0.5);
        else if (id === LAMP) drawGlow(cam, x + 0.5, y + 0.5, 'rgba(255,204,110,0.55)', 108, 0.7 + 0.08 * Math.sin(time * 6 + x));
        else if (id === CORE) drawGlow(cam, x + 0.5, y + 0.5, 'rgba(184,150,255,0.55)', 124, 0.8 + 0.1 * Math.sin(time * 3));
      }
    }
    const b = game.player.body;
    drawGlow(cam, b.x + PLAYER.width / 2, b.y + PLAYER.height / 2, 'rgba(255,238,190,0.32)', 122, 0.8);
    // Player lamp beam into the mined ore face in the mine shot: a bright, hard-edged cone.
    if (run.mode === MODE_PLAY && run.digCell.x >= 0 && run.miningWindup > 0.15 && run.target.valid && world.get(run.digCell.x, run.digCell.y) === ORE) {
      const bmx = b.x + PLAYER.width / 2;
      const bmy = b.y + PLAYER.height / 2;
      const tx = run.target.x + 0.5;
      const ty = run.target.y + 0.5;
      const dx = tx - bmx;
      const dy = ty - bmy;
      const dist = Math.max(0.01, Math.hypot(dx, dy));
      const ux = dx / dist;
      const uy = dy / dist;
      const px = bmx * TILE - cam.x;
      const py = bmy * TILE - cam.y;
      const w = PLAYER.width * TILE;
      const h = PLAYER.height * TILE;
      const lampX = px + (w / 2) * 0.82;
      const lampY = py + (h / 2) * 0.42;
      const coneLen = Math.min(2.8, dist) * TILE;
      const halfW = TILE * 0.32;
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = Math.min(1, run.miningWindup) * 0.55;
      const grad = g.createLinearGradient(0, 0, coneLen, 0);
      grad.addColorStop(0, 'rgba(255,250,220,0.95)');
      grad.addColorStop(0.35, 'rgba(255,240,180,0.55)');
      grad.addColorStop(1, 'rgba(255,220,130,0)');
      g.fillStyle = grad;
      // face toward the target
      const r = Math.atan2(uy, ux);
      g.translate(lampX, lampY);
      g.rotate(r);
      g.beginPath();
      g.moveTo(0, -halfW);
      g.lineTo(coneLen, -halfW * 0.22);
      g.lineTo(coneLen, halfW * 0.22);
      g.lineTo(0, halfW);
      g.closePath();
      g.fill();
      // core beam shaft
      g.globalAlpha = Math.min(1, run.miningWindup) * 0.85;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(255,255,235,0.85)';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(coneLen, 0);
      g.stroke();
      g.restore();
      g.globalAlpha = 1;
    }
  }

  function drawCores(game, cam, time) {
    for (const core of game.world.state.cores) {
      if (core.taken) continue;
      const x = core.x * TILE - cam.x + TILE / 2;
      const y = core.y * TILE - cam.y + TILE / 2;
      if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) continue;
      const bob = Math.sin(time * 2.1 + core.x * 0.9 + core.y) * 4;
      const cy = y + bob;
      const pulse = 1 + Math.sin(time * 3.1 + core.x) * 0.06;
      g.save();
      g.translate(x, cy);
      g.rotate(time * 0.6 + core.x);
      g.fillStyle = 'rgba(143,247,255,0.28)';
      g.fillRect(-18, -18, 36, 36);
      g.restore();
      g.save();
      g.translate(x, cy);
      const s = 10 * pulse;
      g.fillStyle = '#3b2a6b';
      g.fillRect(-s - 3, -s + 2, (s + 3) * 2, (s - 2) * 2);
      g.fillStyle = '#d9b6ff';
      g.beginPath();
      g.moveTo(0, -s - 5);
      g.lineTo(s + 5, 0);
      g.lineTo(0, s + 5);
      g.lineTo(-s - 5, 0);
      g.closePath();
      g.fill();
      g.fillStyle = '#8ff7ff';
      g.beginPath();
      g.moveTo(0, -s + 1);
      g.lineTo(s - 1, 0);
      g.lineTo(0, s - 1);
      g.lineTo(-s + 1, 0);
      g.closePath();
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(-2, -6, 3, 7);
      g.fillRect(-2, 2, 3, 3);
      g.restore();
      for (let i = 0; i < 3; i += 1) {
        const a = time * 1.4 + i * 2.09 + core.x;
        g.fillStyle = i === 1 ? '#ffe9a8' : '#b9f6ff';
        g.globalAlpha = 0.6 + 0.4 * Math.sin(time * 4 + i);
        g.fillRect(Math.round(x + Math.cos(a) * (22 + i * 4)) - 1, Math.round(cy + Math.sin(a) * (18 + i * 3)) - 1, 3, 3);
      }
      g.globalAlpha = 1;
    }
  }

  function drawMotes(game, cam, time) {
    const b = game.player.body;
    const lx = b.x + PLAYER.width / 2;
    const ly = b.y + PLAYER.height / 2;
    for (const m of game.run.motes) {
      const x = m.x * TILE - cam.x;
      const y = m.y * TILE - cam.y;
      if (x < -90 || x > VIEW.width + 90 || y < -90 || y > VIEW.height + 90) continue;
      const bob = Math.sin(time * 2.6 + m.phase) * 3;
      const cy = y + bob;
      drawGlow(cam, m.x, m.y, 'rgba(122,72,255,0.5)', 62, 0.42 + 0.14 * Math.sin(time * 3.2 + m.phase));
      // A knot of smoke, in the same square pixels as the blocks.
      g.globalAlpha = 0.85;
      pixelDisc(x, cy, 18, '#150c24', 6);
      g.globalAlpha = 0.9;
      pixelDisc(x - 5, cy - 3, 13, '#2a1740', 5);
      pixelDisc(x + 6, cy + 4, 11, '#231338', 5);
      pixelDisc(x + 1, cy - 2, 8, '#341d52', 4);
      // Wisps that trail the chase.
      for (let i = 0; i < 5; i += 1) {
        const a = time * 1.8 + m.phase + i * 1.26;
        g.fillStyle = i % 2 === 0 ? 'rgba(123,77,255,0.55)' : 'rgba(90,53,160,0.5)';
        g.fillRect(Math.round(x + Math.cos(a) * (16 + i * 3)) - 1, Math.round(cy + Math.sin(a) * (13 + i * 2)) - 1, 2 + (i % 2), 2);
      }
      // Eyes that follow the lamp.
      const look = Math.atan2(ly - m.y, lx - m.x);
      const ex = Math.round(Math.cos(look) * 3);
      const ey = Math.round(Math.sin(look) * 3);
      g.fillStyle = '#070410';
      g.fillRect(Math.round(x - 8), Math.round(cy - 3), 6, 6);
      g.fillRect(Math.round(x + 2), Math.round(cy - 3), 6, 6);
      g.fillStyle = m.flash > 0.15 ? '#ffffff' : '#ffb3e6';
      g.fillRect(Math.round(x - 7 + ex), Math.round(cy - 2 + ey), 3, 3);
      g.fillRect(Math.round(x + 3 + ex), Math.round(cy - 2 + ey), 3, 3);
      g.fillStyle = 'rgba(255,180,230,0.35)';
      g.fillRect(Math.round(x - 9), Math.round(cy - 6), 2, 2);
      // Health pips: two until the first strike.
      g.fillStyle = '#c9a6ff';
      for (let i = 0; i < m.hp; i += 1) g.fillRect(Math.round(x - 3 + i * 6), Math.round(cy + 14), 3, 2);
      if (m.flash > 0) {
        g.globalAlpha = m.flash * 0.8;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 2;
        g.strokeRect(Math.round(x - 20) + 0.5, Math.round(cy - 20) + 0.5, 40, 40);
        g.globalAlpha = 1;
      }
    }
    g.globalAlpha = 1;
  }

  function surgeEdge(x, time, phase) {
    return Math.sin(x * 0.02 + time * 2.1 + phase) * 8 + Math.sin(x * 0.0075 - time * 1.4) * 14 + Math.sin(x * 0.051 + time * 4.4) * 3;
  }

  function drawSurge(game, cam, time) {
    const s = game.run.surge;
    if (!s) return;
    const cx = s.x * TILE - cam.x;
    const half = (s.width / 2) * TILE;
    const left = cx - half;
    const right = cx + half;
    const frontY = s.front * TILE - cam.y;
    const backY = (s.front + (s.dir < 0 ? SURGE.depth : -SURGE.depth)) * TILE - cam.y;
    const top = Math.min(frontY, backY);
    const bottom = Math.max(frontY, backY);
    if (bottom < -60 || top > VIEW.height + 60) return;
    const x0 = Math.max(-40, left - 40);
    const x1 = Math.min(VIEW.width + 40, right + 40);
    const stepX = 16;

    // The slab itself: bright at the moving face, black at the tail.
    g.beginPath();
    g.moveTo(x0, backY);
    g.lineTo(x1, backY);
    for (let x = x1; x >= x0; x -= stepX) g.lineTo(x, frontY + surgeEdge(x - cx, time, s.phase));
    g.closePath();
    const grad = g.createLinearGradient(0, frontY, 0, backY);
    grad.addColorStop(0, 'rgba(118,56,186,0.94)');
    grad.addColorStop(0.16, 'rgba(64,26,104,0.95)');
    grad.addColorStop(1, 'rgba(5,3,12,0.97)');
    g.fillStyle = grad;
    g.fill();

    // A hot, ragged lip on the moving face.
    g.beginPath();
    for (let x = x0; x <= x1; x += stepX) {
      const y = frontY + surgeEdge(x - cx, time, s.phase);
      if (x === x0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(150,90,255,0.2)';
    g.lineWidth = 14;
    g.stroke();
    g.strokeStyle = 'rgba(222,196,255,0.85)';
    g.lineWidth = 3;
    g.stroke();

    // Embers drifting toward the face, and a few eyes in the dark.
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i += 1) {
      const ex = left + hash2(i, 11) * (right - left);
      const drift = (time * 0.24 + i * 0.137) % 1;
      const ey = backY + (frontY - backY) * drift;
      const sx = Math.round(ex + Math.sin(time * 2 + i) * 5);
      const sy = Math.round(ey);
      if (sy < -10 || sy > VIEW.height + 10 || sx < -10 || sx > VIEW.width + 10) continue;
      g.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(time * 3 + i * 1.7));
      g.fillStyle = i % 4 === 0 ? '#e6d6ff' : i % 3 === 0 ? '#8ff7ff' : '#a06bff';
      const size = i % 3 === 0 ? 3 : 2;
      g.fillRect(sx, sy, size, size);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i += 1) {
      if (Math.sin(time * 1.1 + i * 1.9) < -0.72) continue;
      const ex = left + (0.24 + i * 0.26) * (right - left) + Math.sin(time * 0.8 + i * 2) * 14;
      const ey = backY + (frontY - backY) * (0.4 + i * 0.16) + Math.sin(time * 1.4 + i) * 6;
      if (ey < -10 || ey > VIEW.height + 10) continue;
      g.fillStyle = 'rgba(232,206,255,0.9)';
      g.fillRect(Math.round(ex) - 9, Math.round(ey), 6, 3);
      g.fillRect(Math.round(ex) + 3, Math.round(ey), 6, 3);
      g.fillStyle = '#8ff7ff';
      g.fillRect(Math.round(ex) - 8, Math.round(ey), 2, 3);
      g.fillRect(Math.round(ex) + 4, Math.round(ey), 2, 3);
    }

    // A halo at each shoulder so the column reads before it arrives.
    drawGlow(cam, s.x - s.width / 2, s.front, 'rgba(150,90,255,0.45)', 80, 0.35);
    drawGlow(cam, s.x + s.width / 2, s.front, 'rgba(150,90,255,0.45)', 80, 0.35);
  }

  
  // mining windup sleeve cues the pick and pickups in the mine shot without new assets
  function miningWindup(x, y, w, h, fill, a) {
    const ker = 5;
    g.globalAlpha = a * 0.92;
    g.save();
    g.beginPath();
    g.rect(x + ker, y + ker, w - ker * 2, h - ker * 2);
    g.clip();
    g.fillStyle = fill;
    g.fillRect(x + ker, y + ker, w - ker * 2, h - ker * 2);
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 2;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.restore();
    g.globalAlpha = a;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + w * 0.2, y + h * 0.2);
    g.lineTo(x + w * 0.8, y + h * 0.2);
    g.moveTo(x + w * 0.5, y + h * 0.2);
    g.lineTo(x + w * 0.5, y + h * 0.78);
    g.stroke();
    g.globalAlpha = 1;
  }

  function drawPlayer(game, cam, time) {
    const b = game.player.body;
    if (game.run.invuln > 0 && Math.floor(time * 18) % 2 === 0) return;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const px = b.x * TILE - cam.x;
    const py = b.y * TILE - cam.y;
    const scale = 1.5;
    // Shadow on whichever face is the floor.
    if (b.onGround) {
      g.globalAlpha = 0.36;
      g.fillStyle = '#05060c';
      g.beginPath();
      g.ellipse(px + w / 2, game.run.gravity > 0 ? py + h + 6 : py - 6, w * 0.62 * scale, 5, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
    const walk = b.onGround && Math.abs(b.vx) > 0.5 ? Math.sin(game.run.elapsed * 13) : 0;
    const bob = b.onGround && Math.abs(b.vx) > 0.5 ? Math.abs(Math.sin(game.run.elapsed * 13)) * 1.7 : 0;

    g.save();
    g.translate(px + w / 2, py + h / 2);
    g.scale(b.facing >= 0 ? 1 : -1, game.run.gravity < 0 ? -1 : 1);
    g.scale(scale, scale);
    g.translate(-w / 2, -h / 2 - bob);
    const u = 2; // one sprite pixel
    const P = (x, y, ww, hh, color) => {
      g.fillStyle = color;
      g.fillRect(Math.round(x * u), Math.round(y * u), Math.round(ww * u), Math.round(hh * u));
    };
    // backpack + scarf tail
    P(1.6, 9, 2.4, 6, '#5b3b2c');
    P(3.2, 7.4, 2.8, 1.5, '#b7483e');
    P(2.2, 7.4, 1.4, 1.1, '#8e332e');
    // legs
    const legA = 14.5 + Math.max(-1, walk);
    const legB = 14.5 - Math.max(-1, walk);
    P(4, legA, 2.1, 7.2, '#284a63');
    P(7.4, legB, 2.1, 7.2, '#1f3b50');
    P(3.8, legA + 7.2, 2.6, 2, '#1b2233');
    P(7.2, legB + 7.2, 2.6, 2, '#141a27');
    // coat
    P(3.6, 7, 5.6, 8.3, '#2d6f79');
    P(3.6, 11.2, 5.6, 1.1, '#d6b35b');
    P(4.2, 12.3, 4.6, 2.1, '#245b64');
    P(3.4, 7, 1.1, 8.3, '#3b8d98');
    // arm + pickaxe
    P(8.9, 8.1, 1.8, 5.4, '#2d6f79');
    P(3.6, 8.1, 1.6, 4.6, '#2d6f79');
    const swing = game.run.swing;
    g.save();
    g.translate(9.6 * u, 10.2 * u);
    g.rotate(-0.75 + swing * 1.15 + (walk * 0.04));
    g.fillStyle = '#a97445';
    g.fillRect(0, -1.5, 13 * u, 2.2 * u);
    g.fillStyle = '#c9d4df';
    g.fillRect(10 * u, -3.2 * u, 5.2 * u, 1.9 * u);
    g.fillRect(12.4 * u, -1.4 * u, 2.8 * u, 1.2 * u);
    g.fillStyle = '#7d8b9f';
    g.fillRect(10 * u, 1.2 * u, 3.4 * u, 1.1 * u);
    g.restore();
    // head + helmet
    P(3.9, 1.3, 5.4, 5.6, '#e0a878');
    P(3.6, 0.5, 6, 2.3, '#c08b3c');
    P(3.6, 2.2, 6, 0.9, '#8d6428');
    P(8.4, 2.4, 1.1, 1.7, '#ffd67a');
    P(8.9, 2.6, 0.7, 1.2, '#fff3c4');
    P(4.1, 4.2, 1.2, 1.2, '#2b1d16');
    P(3.9, 3.5, 1.1, 0.8, '#b47c50');
    P(6.6, 5.2, 1.8, 0.6, '#8c5b3b');
    // belt pouch + knee wraps
    P(7.7, 11.6, 1.4, 1.4, '#e0c078');
    P(4, legA + 5, 2.1, 1.1, '#d6b35b');
    P(7.4, legB + 5, 2.1, 1.1, '#d6b35b');
    g.restore();
  }

  function drawAim(game, mouse, cam) {
    if (game.run.mode !== MODE_PLAY) return;
    const cell = game.cellAt(mouse.x, mouse.y);
    const mote = game.moteAtPointer(mouse.x, mouse.y);
    const b = game.player.body;
    const mx = b.x + PLAYER.width / 2;
    const my = b.y + PLAYER.height / 2;
    const inReach = Math.hypot(cell.x + 0.5 - mx, cell.y + 0.5 - my) <= PLAYER.reach;
    const sx = Math.round(cell.x * TILE - cam.x);
    const sy = Math.round(cell.y * TILE - cam.y);
    if (inReach) {
      g.strokeStyle = worldTargetIsCore(game, cell) ? '#ffd98a' : '#eafcff';
      g.lineWidth = 2;
      const c = 8;
      g.beginPath();
      g.moveTo(sx + 1, sy + c); g.lineTo(sx + 1, sy + 1); g.lineTo(sx + c, sy + 1);
      g.moveTo(sx + TILE - c, sy + 1); g.lineTo(sx + TILE - 1, sy + 1); g.lineTo(sx + TILE - 1, sy + c);
      g.moveTo(sx + TILE - 1, sy + TILE - c); g.lineTo(sx + TILE - 1, sy + TILE - 1); g.lineTo(sx + TILE - c, sy + TILE - 1);
      g.moveTo(sx + c, sy + TILE - 1); g.lineTo(sx + 1, sy + TILE - 1); g.lineTo(sx + 1, sy + TILE - c);
      g.stroke();
      const id = game.world.get(cell.x, cell.y);
      if (id !== AIR) {
        const label = id === CORE ? 'AETHER CORE — touch to flip' : BLOCKS[id].name;
        g.font = `11px ${UI_FONT}`;
        const width = g.measureText(label).width + 12;
        g.fillStyle = 'rgba(6,10,20,0.8)';
        g.fillRect(Math.round(sx + TILE / 2 - width / 2), sy - 20, width, 16);
        g.fillStyle = id === CORE ? '#ffd98a' : '#dff9ff';
        g.textAlign = 'center';
        g.fillText(label, sx + TILE / 2, sy - 8);
      }
    } else {
      g.strokeStyle = 'rgba(220,240,255,0.18)';
      g.lineWidth = 1;
      g.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
    }
    if (mote) {
      const mx = mote.x * TILE - cam.x;
      const my = mote.y * TILE - cam.y;
      g.strokeStyle = '#c9a6ff';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(mx, my, 26 + Math.sin(game.run.elapsed * 4) * 2, 0, Math.PI * 2);
      g.stroke();
      g.font = `11px ${UI_FONT}`;
      const label = mote.hp > 1 ? 'SHADE MOTE · click to scatter' : 'SHADE MOTE · one more strike';
      const width = g.measureText(label).width + 12;
      g.fillStyle = 'rgba(10,5,22,0.84)';
      g.fillRect(Math.round(mx - width / 2), Math.round(my - 46), width, 16);
      g.fillStyle = '#e6d6ff';
      g.textAlign = 'center';
      g.fillText(label, mx, my - 34);
      g.textAlign = 'left';
    }
  }

  function worldTargetIsCore(game, cell) {
    return game.world.get(cell.x, cell.y) === CORE;
  }

  function panel(x, y, w, h, opts = {}) {
    g.fillStyle = opts.fill ?? 'rgba(6,10,22,0.82)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = opts.border ?? 'rgba(126,232,222,0.38)';
    g.lineWidth = opts.lineWidth ?? 2;
    g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.fillRect(x + 4, y + 4, w - 8, 1);
    if (opts.notch !== false) {
      g.fillStyle = 'rgba(4,7,16,1)';
      g.fillRect(x - 1, y - 1, 6, 6);
      g.fillRect(x + w - 5, y + h - 5, 6, 6);
      g.strokeStyle = opts.border ?? 'rgba(126,232,222,0.38)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y + 6); g.lineTo(x, y); g.lineTo(x + 6, y);
      g.moveTo(x + w - 6, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w, y + h - 6);
      g.stroke();
    }
  }

  function drawHeart(x, y, filled, s = 3) {
    const rows = [
      [0, 1, 1, 0, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1],
      [0, 1, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 0, 0, 0],
    ];
    for (let r = 0; r < rows.length; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        if (!rows[r][c]) continue;
        g.fillStyle = filled ? (r < 2 ? '#ff7d73' : '#d94a55') : 'rgba(255,255,255,0.13)';
        g.fillRect(x + c * s, y + r * s, s, s);
      }
    }
    if (filled) {
      g.fillStyle = 'rgba(255,235,220,0.7)';
      g.fillRect(x + 2 * s, y + s, s, s);
    }
  }

  function diamond(x, y, r, fill, stroke) {
    g.beginPath();
    g.moveTo(x, y - r);
    g.lineTo(x + r, y);
    g.lineTo(x, y + r);
    g.lineTo(x - r, y);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 1;
      g.stroke();
    }
  }

  function drawMiniBlock(id, x, y, size) {
    const def = BLOCKS[id];
    g.fillStyle = def.color;
    g.fillRect(x, y, size, size);
    if (id === TIMBER) {
      g.fillStyle = def.accent;
      g.fillRect(x + 2, y + 2, size - 4, 2);
      g.fillStyle = '#6b4128';
      g.fillRect(x + 4, y + 2, 2, size - 4);
      g.fillRect(x + size - 7, y + 2, 2, size - 4);
    } else if (id === STONE) {
      g.fillStyle = def.accent;
      g.fillRect(x + 3, y + 3, 5, 3);
      g.fillStyle = '#3d4658';
      g.fillRect(x + 9, y + 8, 6, 2);
      g.fillRect(x + 5, y + 12, 3, 2);
    } else if (id === LAMP) {
      g.fillStyle = '#3a3444';
      g.fillRect(x + 2, y + 2, size - 4, size - 4);
      g.fillStyle = '#ffcf6a';
      g.fillRect(x + 5, y + 5, size - 10, size - 10);
      g.fillStyle = '#fff3c4';
      g.fillRect(x + 8, y + 8, size - 16, size - 16);
    }
    g.strokeStyle = 'rgba(4,7,14,0.55)';
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  }

  function drawHud(game, best) {
    const { run } = game;
    // Vitals.
    panel(20, 18, 268, 96);
    g.textAlign = 'left';
    g.fillStyle = '#9ff7e2';
    g.font = `bold 16px ${UI_FONT}`;
    g.fillText('VITALS', 34, 36);
    for (let i = 0; i < MAX_HEALTH; i += 1) drawHeart(38 + i * 26, 46, i < run.health, 4);
    g.fillStyle = '#f4fcff';
    g.font = `bold 34px ${UI_FONT}`;
    g.fillText(`SCORE ${fmt(run.score)}`, 34, 100);

    // Cores.
    const cw = 372;
    panel(VIEW.width / 2 - cw / 2, 18, cw, 74);
    g.textAlign = 'center';
    g.fillStyle = '#e6cfff';
    g.font = `bold 16px ${UI_FONT}`;
    g.fillText('AETHER CORES', VIEW.width / 2, 36);
    for (let i = 0; i < CORES; i += 1) {
      const x = VIEW.width / 2 - (CORES - 1) * 22 + i * 44;
      const y = 58;
      if (i < run.cores) {
        diamond(x, y, 13, '#9ff7ff', '#e6cfff');
        diamond(x, y, 6, '#ffffff');
      } else {
        diamond(x, y, 13, 'rgba(255,255,255,0.06)', 'rgba(170,200,232,0.45)');
      }
    }

    // Gravity clock.
    const tx = VIEW.width - 300;
    panel(tx, 18, 280, 92);
    g.textAlign = 'left';
    g.fillStyle = run.gravityTimer < 10 ? '#ff9c7a' : '#9ff7e2';
    g.font = `bold 16px ${UI_FONT}`;
    g.fillText('GRAVITY CLOCK', tx + 16, 36);
    const up = run.gravity < 0;
    g.fillStyle = up ? '#b58cff' : '#ffd27a';
    g.beginPath();
    if (up) {
      g.moveTo(tx + 32, 52);
      g.lineTo(tx + 48, 52);
      g.lineTo(tx + 40, 40);
    } else {
      g.moveTo(tx + 32, 40);
      g.lineTo(tx + 48, 40);
      g.lineTo(tx + 40, 52);
    }
    g.closePath();
    g.fill();
    g.fillStyle = '#fbfdff';
    g.font = `bold 40px ${UI_FONT}`;
    g.fillText(timeText(run.gravityTimer), tx + 62, 64);
    g.textAlign = 'right';
    g.font = `bold 12px ${UI_FONT}`;
    g.fillStyle = up ? '#e6cfff' : '#ffe6b3';
    g.fillText(up ? 'FALLING  UP' : 'FALLING  DOWN', tx + 264, 84);
    const ratio = Math.max(0, Math.min(1, run.gravityTimer / 45));
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(tx + 16, 94, 248, 6);
    g.fillStyle = ratio < 0.22 ? '#ff7d73' : ratio < 0.5 ? '#ffc85e' : '#7ff0cf';
    g.fillRect(tx + 16, 94, 248 * ratio, 6);

    // Void surge meter: time until the floor sends one, or how close this one is.
    const vx = VIEW.width - 300;
    const vy = 122;
    const surge = run.surge;
    panel(vx, vy, 280, 84);
    g.textAlign = 'left';
    g.font = `bold 14px ${UI_FONT}`;
    g.fillStyle = surge ? '#ffc0a0' : '#9ff7e2';
    g.fillText('VOID SURGE', vx + 18, vy + 22);
    g.textAlign = 'right';
    g.font = `bold 15px ${UI_FONT}`;
    g.fillStyle = surge ? '#ffd6b8' : 'rgba(210,238,248,0.78)';
    const nextIn = Math.max(0, SURGE.period - run.surgeClock);
    g.fillText(surge ? (surge.dir < 0 ? 'CLIMBING' : 'FALLING') : `NEXT ${timeText(nextIn)}`, vx + 264, vy + 22);
    const barX = vx + 18;
    const barY = vy + 32;
    const barW = 244;
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.fillRect(barX, barY, barW, 13);
    if (surge) {
      const danger = Math.max(0, Math.min(1, run.surgeDanger ?? 0));
      g.fillStyle = danger > 0.66 ? '#ff7d73' : danger > 0.33 ? '#ffb35e' : '#c9a6ff';
      g.fillRect(barX, barY, Math.max(2, barW * danger), 13);
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.fillRect(barX, barY, Math.max(2, barW * danger), 2);
      g.textAlign = 'left';
      g.font = `bold 13px ${UI_FONT}`;
      g.fillStyle = danger > 0.6 ? '#ffd6b8' : 'rgba(230,245,252,0.8)';
      g.fillText(`${Math.round(danger * 100)}% TO YOUR LAMP`, barX, vy + 66);
      g.textAlign = 'right';
      g.font = `bold 14px ${UI_FONT}`;
      g.fillStyle = '#e6cfff';
      g.fillText(`${run.motes.length} MOTES`, vx + 264, vy + 66);
    } else {
      const charge = Math.max(0, Math.min(1, run.surgeClock / SURGE.period));
      g.fillStyle = 'rgba(125,226,210,0.6)';
      g.fillRect(barX, barY, Math.max(1, barW * charge), 13);
      g.textAlign = 'left';
      g.font = `bold 13px ${UI_FONT}`;
      g.fillStyle = 'rgba(230,245,252,0.82)';
      g.fillText(`${run.motes.length} MOTES · ${run.moteKills} FELLED`, barX, vy + 66);
      g.textAlign = 'right';
      g.font = `bold 14px ${UI_FONT}`;
      g.fillStyle = '#9fe6dd';
      g.fillText('ALL QUIET', vx + 264, vy + 66);
    }

    // Hotbar.
    const slots = 3;
    const slotSize = 68;
    const gap = 8;
    const total = slots * slotSize + (slots - 1) * gap;
    const hx = VIEW.width / 2 - total / 2;
    const hy = VIEW.height - 96;
    panel(hx - 12, hy - 12, total + 24, slotSize + 24, { fill: 'rgba(5,9,19,0.7)', notch: false });
    for (let i = 0; i < slots; i += 1) {
      const x = hx + i * (slotSize + gap);
      const selected = run.slot === i;
      g.fillStyle = selected ? 'rgba(74,220,207,0.18)' : 'rgba(255,255,255,0.035)';
      g.fillRect(x, hy, slotSize, slotSize);
      g.strokeStyle = selected ? '#7ff0df' : 'rgba(180,210,230,0.22)';
      g.lineWidth = selected ? 2 : 1;
      g.strokeRect(x + 0.5, hy + 0.5, slotSize - 1, slotSize - 1);
      drawMiniBlock([TIMBER, STONE, LAMP][i], x + 14, hy + 13, 34);
      g.textAlign = 'left';
      g.font = `bold 11px ${UI_FONT}`;
      g.fillStyle = selected ? '#eafffb' : 'rgba(220,240,240,0.55)';
      g.fillText(String(i + 1), x + 5, hy + 13);
      g.textAlign = 'right';
      g.font = `bold 13px ${UI_FONT}`;
      g.fillStyle = selected ? '#ffd98a' : '#cfe3ea';
      const stock = run.stock[[TIMBER, STONE, LAMP][i]];
      g.fillText(String(stock), x + slotSize - 5, hy + 14);
      g.textAlign = 'center';
      g.font = `9px ${UI_FONT}`;
      g.fillStyle = selected ? '#bff9ef' : 'rgba(190,215,225,0.5)';
      g.fillText(['TIMBER', 'STONE', 'LAMP'][i], x + slotSize / 2, hy + 61);
    }

    // A quiet early hint.
    if (run.time < 11) {
      g.textAlign = 'center';
      g.font = `12px ${UI_FONT}`;
      g.fillStyle = 'rgba(233,250,255,0.72)';
      g.fillText('LEFT CLICK mine or scatter a mote  ·  RIGHT CLICK build  ·  SPACE leap  ·  the bell flips gravity', VIEW.width / 2, VIEW.height - 114);
    }

    // Pickup message.
    if (run.messageTime > 0 && run.message) {
      const alpha = Math.min(1, run.messageTime * 2);
      g.globalAlpha = alpha;
      g.font = `bold 15px ${UI_FONT}`;
      const w = g.measureText(run.message).width + 36;
      g.fillStyle = 'rgba(5,9,19,0.82)';
      g.fillRect(VIEW.width / 2 - w / 2, 106, w, 32);
      g.strokeStyle = 'rgba(143,247,255,0.45)';
      g.strokeRect(VIEW.width / 2 - w / 2 + 0.5, 106.5, w - 1, 31);
      g.fillStyle = '#eafffb';
      g.textAlign = 'center';
      g.fillText(run.message, VIEW.width / 2, 127);
      g.globalAlpha = 1;
    }

    // Ten-second warning: the one thing a new quarry hand needs to know before the bell.
    if (run.gravityTimer <= 10 && run.bannerTime <= 0) {
      const pulse = 0.55 + 0.45 * Math.sin(run.elapsed * 5);
      g.globalAlpha = pulse;
      g.textAlign = 'center';
      g.font = `bold 14px ${UI_FONT}`;
      g.fillStyle = '#ffbd7a';
      g.fillText(`FLIP IN ${Math.ceil(run.gravityTimer)}s  ·  ${run.gravity < 0 ? 'BUILD A FLOOR' : 'BUILD A CEILING'}`, VIEW.width / 2, 174);
      g.globalAlpha = 1;
    }

    // Five-second warning for the surge, separate from the bell's warning.
    if (!run.surge && run.surgeClock > SURGE.period - SURGE.warning && run.bannerTime <= 0) {
      const pulse = 0.55 + 0.45 * Math.sin(run.elapsed * 6);
      g.globalAlpha = pulse;
      g.textAlign = 'center';
      g.font = `bold 14px ${UI_FONT}`;
      g.fillStyle = '#d9b6ff';
      g.fillText(`VOID SURGE IN ${Math.ceil(SURGE.period - run.surgeClock)}s  ·  LEAVE THE FLOOR`, VIEW.width / 2, 204);
      g.globalAlpha = 1;
    }

    // Gravity-flip banner.
    if (run.bannerTime > 0 && run.banner) {
      const k = Math.min(1, run.bannerTime / 0.6);
      g.globalAlpha = k;
      g.textAlign = 'center';
      g.font = `bold 30px ${UI_FONT}`;
      g.fillStyle = 'rgba(4,7,16,0.65)';
      g.fillRect(0, 150, VIEW.width, 46);
      g.fillStyle = run.gravity < 0 ? '#d9b6ff' : '#ffe1a0';
      g.fillText(run.banner, VIEW.width / 2, 181);
      g.globalAlpha = 1;
    }

    // Mute flag and a tiny control line.
    g.textAlign = 'left';
    g.font = `10px ${UI_FONT}`;
    g.fillStyle = 'rgba(210,235,240,0.45)';
    g.fillText('P pause   R restart   M sound', 22, VIEW.height - 16);
    if (best > 0) {
      g.textAlign = 'right';
      g.fillStyle = 'rgba(255,217,138,0.65)';
      g.fillText(`BEST ${fmt(best)}`, VIEW.width - 24, VIEW.height - 16);
    }
  }

  function drawTitle(game, best) {
    if (game.run.coverShowcase) {
      drawCoverTitle(game, best);
      return;
    }
    const t = game.run.elapsed;
    g.fillStyle = 'rgba(4,6,16,0.34)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    const topGrad = g.createLinearGradient(0, 0, 0, VIEW.height);
    topGrad.addColorStop(0, 'rgba(4,6,16,0.88)');
    topGrad.addColorStop(0.32, 'rgba(4,6,16,0.42)');
    topGrad.addColorStop(0.62, 'rgba(4,6,16,0.5)');
    topGrad.addColorStop(1, 'rgba(4,6,16,0.9)');
    g.fillStyle = topGrad;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    // A floating core above the wordmark.
    g.save();
    g.translate(VIEW.width / 2, 68 + Math.sin(t * 1.7) * 5);
    g.rotate(t * 0.5);
    g.fillStyle = 'rgba(143,247,255,0.16)';
    g.fillRect(-32, -32, 64, 64);
    diamond(0, 0, 22, '#d9b6ff', '#8ff7ff');
    diamond(0, 0, 11, '#8ff7ff');
    diamond(0, 0, 4, '#ffffff');
    g.restore();

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = LOGO_FONT;
    // The wordmark: deep shadow, thick outline, icy fill.
    g.fillStyle = '#050812';
    g.fillText('SKYFALL', VIEW.width / 2 + 7, 159 + 7);
    g.lineWidth = 9;
    g.strokeStyle = '#091220';
    g.strokeText('SKYFALL', VIEW.width / 2, 159);
    const wordGrad = g.createLinearGradient(0, 112, 0, 205);
    wordGrad.addColorStop(0, '#f4ffff');
    wordGrad.addColorStop(0.55, '#b9f6ff');
    wordGrad.addColorStop(1, '#62c9ce');
    g.fillStyle = wordGrad;
    g.fillText('SKYFALL', VIEW.width / 2, 159);
    g.font = "900 58px 'Arial Black', Impact, 'DejaVu Sans Mono', monospace";
    g.lineWidth = 7;
    g.strokeStyle = '#091220';
    g.strokeText('QUARRY', VIEW.width / 2, 230);
    const gold = g.createLinearGradient(0, 200, 0, 258);
    gold.addColorStop(0, '#fff0b0');
    gold.addColorStop(1, '#e3a33f');
    g.fillStyle = gold;
    g.fillText('QUARRY', VIEW.width / 2, 230);
    g.fillStyle = 'rgba(255,235,190,0.85)';
    g.fillRect(VIEW.width / 2 - 175, 267, 350, 1);

    g.font = `13px ${UI_FONT}`;
    g.fillStyle = '#9fe9e2';
    g.fillText('A GRAVITY-SHIFTING BLOCK EXPEDITION', VIEW.width / 2, 286);

    // Three instruction cards.
    const cards = [
      {
        title: 'MINE',
        kicker: 'LEFT CLICK',
        lines: ['Break turf, slate and lumen ore.', 'Click a shade mote to scatter it.'],
        icon: 'pick',
      },
      {
        title: 'BUILD',
        kicker: 'RIGHT CLICK',
        lines: ['Raise timber, stone and sunlamps.', 'Bridges hold under either gravity.'],
        icon: 'build',
      },
      {
        title: 'FLIP',
        kicker: 'EVERY 45 SECONDS',
        lines: ['The sky becomes the floor every 45s.', 'Every 30s the void surges up.'],
        icon: 'flip',
      },
    ];
    const cw = 306;
    const ch = 116;
    const gap = 20;
    const startX = VIEW.width / 2 - (cw * 3 + gap * 2) / 2;
    const cy = 320;
    for (let i = 0; i < cards.length; i += 1) {
      const x = startX + i * (cw + gap);
      const card = cards[i];
      panel(x, cy, cw, ch, { fill: 'rgba(7,11,25,0.8)', border: 'rgba(126,232,222,0.22)' });
      drawCardIcon(card.icon, x + 30, cy + 32, t);
      g.textAlign = 'left';
      g.font = `bold 18px ${UI_FONT}`;
      g.fillStyle = '#eafffb';
      g.fillText(card.title, x + 58, cy + 28);
      g.font = `9px ${UI_FONT}`;
      g.fillStyle = '#8fe1d8';
      g.fillText(card.kicker, x + 58, cy + 43);
      g.font = `12px ${UI_FONT}`;
      g.fillStyle = 'rgba(222,242,248,0.78)';
      g.fillText(card.lines[0], x + 16, cy + 70);
      g.fillText(card.lines[1], x + 16, cy + 88);
    }

    g.textAlign = 'center';
    g.font = `bold 17px ${UI_FONT}`;
    g.fillStyle = '#ffe1a0';
    g.fillText('RECOVER 8 AETHER CORES  ·  EACH ONE INVERTS THE SKY', VIEW.width / 2, 472);
    g.font = `12px ${UI_FONT}`;
    g.fillStyle = 'rgba(225,242,246,0.68)';
    g.fillText('Aether cores also stitch one heart back onto your run.', VIEW.width / 2, 492);

    // Call to action.
    const pulse = 0.55 + 0.45 * Math.sin(t * 3.2);
    const bx = VIEW.width / 2 - 230;
    const by = 510;
    g.fillStyle = `rgba(78,230,207,${0.1 + pulse * 0.08})`;
    g.fillRect(bx - 5, by - 5, 470, 70);
    g.strokeStyle = `rgba(143,247,255,${0.55 + pulse * 0.4})`;
    g.lineWidth = 2;
    g.strokeRect(bx + 0.5, by + 0.5, 459, 59);
    g.fillStyle = 'rgba(8,20,28,0.86)';
    g.fillRect(bx + 3, by + 3, 454, 54);
    g.font = `bold 22px ${UI_FONT}`;
    g.fillStyle = '#eafffb';
    g.fillText('PRESS SPACE  ·  DROP IN', VIEW.width / 2, by + 31);
    g.font = `10px ${UI_FONT}`;
    g.fillStyle = 'rgba(190,240,235,0.7)';
    g.fillText('or click anywhere', VIEW.width / 2, by + 48);

    g.font = `11px ${UI_FONT}`;
    g.fillStyle = 'rgba(219,240,244,0.72)';
    g.fillText('A / D move   ·   W or SPACE leap   ·   LEFT mine   ·   RIGHT build   ·   1-3 blocks   ·   P pause   ·   R restart   ·   M mute', VIEW.width / 2, 606);
    g.font = `11px ${UI_FONT}`;
    g.fillStyle = 'rgba(255,225,160,0.8)';
    g.fillText(`Gravity flips in 45s${best > 0 ? `        BEST SCORE ${fmt(best)}` : ''}`, VIEW.width / 2, 632);
    g.fillStyle = 'rgba(143,247,255,0.3)';
    g.fillRect(VIEW.width / 2 - 260, 648, 520, 1);

    g.textAlign = 'right';
    g.font = `10px ${UI_FONT}`;
    g.fillStyle = 'rgba(200,225,235,0.42)';
    g.fillText('no images · no network · one small canvas and a very rude sky', VIEW.width - 24, VIEW.height - 18);
    g.textAlign = 'left';
    g.fillText('v1.0  ·  SKYFALL QUARRY', 24, VIEW.height - 18);
    g.textBaseline = 'alphabetic';
  }

  /** The cover's pickup reward: the in-play toast's dress, kept clear of the wordmark and the scene. */
  function drawCoverPickup(game) {
    const { run } = game;
    if (!run.message || run.messageTime <= 0) return;
    g.globalAlpha = Math.min(1, run.messageTime * 2);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 15px ${UI_FONT}`;
    const w = g.measureText(run.message).width + 62;
    const cx = VIEW.width - 46 - w / 2;
    const cy = 116;
    g.fillStyle = 'rgba(5,9,19,0.9)';
    g.fillRect(cx - w / 2, cy - 17, w, 34);
    g.strokeStyle = 'rgba(143,247,255,0.55)';
    g.lineWidth = 1;
    g.strokeRect(cx - w / 2 + 0.5, cy - 16.5, w - 1, 33);
    diamond(cx - w / 2 + 20, cy, 8, '#d9b6ff', '#8ff7ff');
    diamond(cx - w / 2 + 20, cy, 3, '#ffffff');
    g.fillStyle = '#eafffb';
    g.fillText(run.message, cx + 10, cy + 1);
    g.globalAlpha = 1;
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
  }

  /** The cover: a left-hand wordmark and threat brief beside a staged bridge, pickup and surge. */
  function drawCoverTitle(game, best) {
    const t = game.run.elapsed;
    const veil = g.createLinearGradient(0, 0, VIEW.width * 0.8, 0);
    veil.addColorStop(0, 'rgba(4,6,16,0.95)');
    veil.addColorStop(0.55, 'rgba(4,6,16,0.85)');
    veil.addColorStop(1, 'rgba(4,6,16,0)');
    g.fillStyle = veil;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    const topGrad = g.createLinearGradient(0, 0, 0, 112);
    topGrad.addColorStop(0, 'rgba(4,6,16,0.85)');
    topGrad.addColorStop(1, 'rgba(4,6,16,0)');
    g.fillStyle = topGrad;
    g.fillRect(0, 0, VIEW.width, 112);
    const bottomGrad = g.createLinearGradient(0, VIEW.height - 92, 0, VIEW.height);
    bottomGrad.addColorStop(0, 'rgba(4,6,16,0)');
    bottomGrad.addColorStop(1, 'rgba(4,6,16,0.9)');
    g.fillStyle = bottomGrad;
    g.fillRect(0, VIEW.height - 92, VIEW.width, 92);

    const x = 66;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.font = `11px ${UI_FONT}`;
    g.fillStyle = '#8fe1d8';
    g.fillText('A GRAVITY-SHIFTING BLOCK EXPEDITION', x, 60);

    // The wordmark: SKYFALL and QUARRY locked at one scale, so the cover reads as one name.
    g.font = "900 78px 'Arial Black', Impact, 'DejaVu Sans Mono', monospace";
    g.lineWidth = 9;
    g.strokeStyle = '#091220';
    g.strokeText('SKYFALL', x, 148);
    const wordGrad = g.createLinearGradient(0, 80, 0, 152);
    wordGrad.addColorStop(0, '#f4ffff');
    wordGrad.addColorStop(0.55, '#b9f6ff');
    wordGrad.addColorStop(1, '#62c9ce');
    g.fillStyle = wordGrad;
    g.fillText('SKYFALL', x, 148);
    g.strokeText('QUARRY', x, 224);
    const gold = g.createLinearGradient(0, 170, 0, 228);
    gold.addColorStop(0, '#fff0b0');
    gold.addColorStop(1, '#e3a33f');
    g.fillStyle = gold;
    g.fillText('QUARRY', x, 224);
    g.fillStyle = 'rgba(255,235,190,0.8)';
    g.fillRect(x, 244, 392, 1);
    // One line of consequence: the twist, stated plainly.
    g.font = `bold 17px ${UI_FONT}`;
    g.fillStyle = '#ffe1a0';
    g.fillText('GRAVITY FLIPS, UNBRACED BUILDS FALL UP', x, 268);

    // Three threats with small procedural glyphs.
    const notes = [
      { icon: 'mote', title: 'SHADE MOTES', line: 'They chase your lamp. Click to scatter them.', tag: `+${POINTS.mote + POINTS.moteKill}` },
      { icon: 'surge', title: 'VOID SURGE', line: 'Every 30s it climbs out of the floor.', tag: `+${POINTS.surge}` },
      { icon: 'bell', title: 'GRAVITY BELL', line: 'The ceiling becomes the floor. Build both ways.', tag: '45s' },
    ];
    let ny = 310;
    for (const note of notes) {
      drawThreatIcon(note.icon, x + 14, ny + 12, t);
      g.textAlign = 'left';
      g.font = `bold 13px ${UI_FONT}`;
      g.fillStyle = '#eafffb';
      g.fillText(note.title, x + 42, ny + 8);
      g.textAlign = 'right';
      g.font = `10px ${UI_FONT}`;
      g.fillStyle = '#ffd98a';
      g.fillText(note.tag, x + 392, ny + 8);
      g.textAlign = 'left';
      g.font = `11px ${UI_FONT}`;
      g.fillStyle = 'rgba(222,242,248,0.72)';
      g.fillText(note.line, x + 42, ny + 25);
      ny += 48;
    }

    // Call to action, above the field notes.
    const pulse = 0.55 + 0.45 * Math.sin(t * 3.2);
    const by = 462;
    g.fillStyle = `rgba(78,230,207,${0.1 + pulse * 0.07})`;
    g.fillRect(x - 5, by - 5, 402, 60);
    g.strokeStyle = `rgba(143,247,255,${0.5 + pulse * 0.4})`;
    g.lineWidth = 2;
    g.strokeRect(x + 0.5, by + 0.5, 391, 49);
    g.fillStyle = 'rgba(8,20,28,0.86)';
    g.fillRect(x + 3, by + 3, 386, 44);
    g.font = `bold 20px ${UI_FONT}`;
    g.fillStyle = '#eafffb';
    g.fillText('PRESS SPACE  ·  DROP IN', x + 18, by + 31);
    g.font = `10px ${UI_FONT}`;
    g.fillStyle = 'rgba(190,240,235,0.7)';
    g.fillText('or click anywhere', x + 18, by + 45);

    g.font = `11px ${UI_FONT}`;
    g.fillStyle = 'rgba(219,240,244,0.7)';
    g.fillText('A / D move  ·  SPACE leap  ·  LEFT click  ·  RIGHT build  ·  R restart', x, 548);
    if (best > 0) {
      g.fillStyle = 'rgba(255,225,160,0.85)';
      g.fillText(`BEST SCORE ${fmt(best)}`, x, 570);
    }

    drawCoverPickup(game);

    g.textAlign = 'right';
    g.font = `10px ${UI_FONT}`;
    g.fillStyle = 'rgba(200,225,235,0.45)';
    g.fillText('no images · no network · procedural art and synth audio', VIEW.width - 24, VIEW.height - 18);
    g.textAlign = 'left';
    g.fillText('v1.1  ·  SKYFALL QUARRY', 24, VIEW.height - 18);
  }

  function drawThreatIcon(kind, x, y, t) {
    if (kind === 'mote') {
      g.fillStyle = '#1a0f2b';
      g.fillRect(x - 10, y - 8, 20, 16);
      g.fillStyle = '#2a1740';
      g.fillRect(x - 14, y - 4, 28, 8);
      g.fillStyle = '#7b4dff';
      g.fillRect(x - 12, y - 2, 3, 3);
      g.fillRect(x + 9, y - 2, 3, 3);
      g.fillStyle = '#ffb3e6';
      g.fillRect(x - 7, y - 3, 4, 4);
      g.fillRect(x + 3, y - 3, 4, 4);
    } else if (kind === 'surge') {
      const bob = Math.sin(t * 3) * 2;
      g.fillStyle = 'rgba(112,52,178,0.85)';
      g.fillRect(x - 13, y - 2 + bob, 26, 14);
      g.fillStyle = '#d9b6ff';
      g.fillRect(x - 13, y - 3 + bob, 26, 2);
      g.fillStyle = '#8ff7ff';
      g.fillRect(x - 8, y + 5 + bob, 2, 2);
      g.fillRect(x + 4, y + 8 + bob, 2, 2);
    } else {
      g.strokeStyle = '#d9b6ff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, y + 10);
      g.lineTo(x, y - 8);
      g.moveTo(x - 7, y);
      g.lineTo(x, y - 8);
      g.lineTo(x + 7, y);
      g.stroke();
      g.fillStyle = '#ffd98a';
      g.fillRect(x - 3, y + 11, 6, 3);
    }
  }

  function drawCardIcon(kind, x, y, t) {
    if (kind === 'pick') {
      g.save();
      g.translate(x, y);
      g.rotate(-0.55);
      g.fillStyle = '#a97445';
      g.fillRect(-2, -12, 4, 28);
      g.fillStyle = '#c9d4df';
      g.fillRect(-16, -16, 32, 5);
      g.fillRect(-18, -12, 6, 5);
      g.fillRect(12, -12, 6, 5);
      g.fillStyle = '#7d8b9f';
      g.fillRect(-10, -11, 20, 3);
      g.restore();
      g.fillStyle = '#6bffce';
      g.fillRect(x + 11, y + 8, 3, 3);
    } else if (kind === 'build') {
      drawMiniBlock(STONE, x - 16, y - 2, 20);
      drawMiniBlock(TIMBER, x + 4, y - 10, 18);
      g.fillStyle = '#ffcf6a';
      g.fillRect(x - 4, y + 9, 10, 8);
      g.fillStyle = '#fff3c4';
      g.fillRect(x - 1, y + 11, 4, 4);
    } else {
      const bob = Math.sin(t * 2.4) * 3;
      g.strokeStyle = '#d9b6ff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, y + 16 + bob);
      g.lineTo(x, y - 14 + bob);
      g.moveTo(x - 8, y + 8 + bob);
      g.lineTo(x, y + 16 + bob);
      g.lineTo(x + 8, y + 8 + bob);
      g.stroke();
      g.fillStyle = '#8ff7ff';
      g.fillRect(x - 3, y - 20 + bob, 6, 6);
      g.fillRect(x - 6, y - 14 + bob, 12, 4);
    }
  }

  function drawCardOverlay(game, best) {
    const { run } = game;
    g.fillStyle = 'rgba(3,5,13,0.66)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 700;
    const h = run.mode === MODE_PAUSED ? 360 : 400;
    const x = VIEW.width / 2 - w / 2;
    const y = VIEW.height / 2 - h / 2 - 10;
    panel(x, y, w, h, { fill: 'rgba(7,11,24,0.94)', border: 'rgba(143,247,255,0.5)', lineWidth: 2 });
    g.textAlign = 'center';
    if (run.mode === MODE_WON) {
      g.font = `bold 20px ${UI_FONT}`;
      g.fillStyle = '#8ff7ff';
      g.fillText('THE SKY GIVES UP ITS LIGHT', VIEW.width / 2, y + 58);
      g.font = "900 58px 'Arial Black', Impact, 'DejaVu Sans Mono', monospace";
      g.fillStyle = '#ffe1a0';
      g.fillText('SKY RECLAIMED', VIEW.width / 2, y + 126);
      diamond(VIEW.width / 2 - 220, y + 104, 15, '#8ff7ff', '#d9b6ff');
      diamond(VIEW.width / 2 + 220, y + 104, 15, '#8ff7ff', '#d9b6ff');
      g.font = `16px ${UI_FONT}`;
      g.fillStyle = '#e9fbff';
      g.fillText(`${run.cores} of ${CORES} aether cores recovered  ·  the quarry is yours`, VIEW.width / 2, y + 166);
      g.font = `14px ${UI_FONT}`;
      g.fillStyle = 'rgba(220,242,248,0.78)';
      g.fillText(`TIME ${timeText(run.time)}   ·   FINAL SCORE ${fmt(run.score)}   ·   FLIPS ${run.flips}`, VIEW.width / 2, y + 204);
      g.fillText(`${run.dug} blocks mined   ·   ${run.placed} built   ·   ${run.health} hearts left`, VIEW.width / 2, y + 228);
      g.fillText(`${run.moteKills} shade motes felled   ·   ${run.surgeCount} void surges survived`, VIEW.width / 2, y + 252);
      if (best > 0) {
        g.fillStyle = '#ffd98a';
        g.fillText(`BEST SCORE ${fmt(best)}`, VIEW.width / 2, y + 278);
      }
    } else if (run.mode === MODE_LOST) {
      g.font = `bold 18px ${UI_FONT}`;
      g.fillStyle = '#ff9c8a';
      g.fillText('RUN OVER', VIEW.width / 2, y + 56);
      const reason = run.reason || 'The sky had other plans';
      g.font = `bold 38px ${UI_FONT}`;
      if (g.measureText(reason).width > 630) g.font = `bold 27px ${UI_FONT}`;
      g.fillStyle = '#f4fdff';
      g.fillText(reason, VIEW.width / 2, y + 112);
      g.font = `16px ${UI_FONT}`;
      g.fillStyle = '#e1f6fa';
      g.fillText(`${run.cores} of ${CORES} cores  ·  score ${fmt(run.score)}  ·  ${timeText(run.time)}`, VIEW.width / 2, y + 160);
      g.fillStyle = 'rgba(210,238,244,0.7)';
      g.font = `13px ${UI_FONT}`;
      const tip = run.reason.includes('void surge')
        ? 'The void climbs every 30s. Slip sideways out of its column, or turn the bell before it reaches you.'
        : run.reason.includes('shade')
          ? 'Shade motes pass through stone. Aim at one and click to scatter it before it touches your lamp.'
          : run.reason.includes('void')
            ? 'The bell turns gravity every 45s. Watch the clock; the sky becomes the floor.'
            : run.reason.includes('rubble')
              ? 'Rubble falls both ways. A timber roof, or a stone floor overhead, is a shelter.'
              : 'Aether cores sit on both the ground and the ceiling. Mind the gaps between islands.';
      wrapText(tip, VIEW.width / 2, y + 192, 580, 20);
      g.fillStyle = '#ffd98a';
      g.font = `14px ${UI_FONT}`;
      g.fillText(`${run.dug} blocks mined  ·  ${run.placed} built  ·  ${run.moteKills} motes felled`, VIEW.width / 2, y + 246);
      g.fillText(`${run.surgeCount} void surges survived  ·  ${run.flips} gravity flips`, VIEW.width / 2, y + 270);
    } else {
      g.font = "900 54px 'Arial Black', Impact, 'DejaVu Sans Mono', monospace";
      g.fillStyle = '#eafffb';
      g.fillText('PAUSED', VIEW.width / 2, y + 118);
      g.font = `15px ${UI_FONT}`;
      g.fillStyle = 'rgba(220,242,248,0.8)';
      g.fillText('The sky is holding its breath.', VIEW.width / 2, y + 166);
      g.fillText(`Cores ${run.cores} / ${CORES}   ·   score ${fmt(run.score)}   ·   ${timeText(run.gravityTimer)} to the flip`, VIEW.width / 2, y + 196);
    }
    const pulse = 0.6 + 0.4 * Math.sin(run.elapsed * 3);
    g.textAlign = 'center';
    if (run.mode === MODE_PAUSED) {
      g.font = `bold 20px ${UI_FONT}`;
      g.fillStyle = '#8ff7ff';
      g.globalAlpha = pulse;
      g.fillText('PRESS P OR SPACE TO CONTINUE', VIEW.width / 2, y + h - 54);
      g.globalAlpha = 1;
      g.font = `11px ${UI_FONT}`;
      g.fillStyle = 'rgba(210,238,244,0.55)';
      g.fillText('R abandons this run and seeds a new quarry.', VIEW.width / 2, y + h - 28);
    } else {
      // A key-cap restart prompt: the one control a run's end must make obvious.
      const keyY = y + h - 92;
      g.globalAlpha = 0.75 + 0.25 * pulse;
      g.fillStyle = 'rgba(255,225,160,0.16)';
      g.fillRect(VIEW.width / 2 - 22, keyY - 22, 44, 44);
      g.strokeStyle = '#ffd98a';
      g.lineWidth = 2;
      g.strokeRect(VIEW.width / 2 - 21.5, keyY - 21.5, 43, 43);
      g.font = `bold 22px ${UI_FONT}`;
      g.fillStyle = '#ffe9b8';
      g.fillText('R', VIEW.width / 2, keyY + 8);
      g.globalAlpha = 1;
      g.font = `bold 18px ${UI_FONT}`;
      g.fillStyle = '#ffd98a';
      g.fillText('RESTART', VIEW.width / 2, keyY + 48);
      g.font = `11px ${UI_FONT}`;
      g.fillStyle = 'rgba(210,238,244,0.6)';
      g.fillText('SPACE or ENTER also seeds a fresh quarry  ·  best score is kept', VIEW.width / 2, keyY + 68);
    }
    g.textAlign = 'left';
  }

  function wrapText(text, cx, y, maxWidth, lineHeight) {
    g.textAlign = 'center';
    const words = text.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (g.measureText(test).width > maxWidth && line) {
        g.fillText(line, cx, y);
        y += lineHeight;
        line = word;
      } else line = test;
    }
    if (line) g.fillText(line, cx, y);
  }

  function drawFlash(game) {
    const { run } = game;
    if (run.flipFlash > 0.01) {
      g.fillStyle = run.gravity < 0 ? `rgba(190,160,255,${run.flipFlash * 0.12})` : `rgba(255,215,150,${run.flipFlash * 0.1})`;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (run.skyMix > 0.01) {
      g.fillStyle = `rgba(80,20,90,${run.skyMix * 0.05})`;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    // The floor side of the screen bruises violet as the surge closes in.
    const danger = run.surgeDanger ?? 0;
    if (danger > 0.35) {
      const a = (danger - 0.35) * 0.5;
      const below = run.gravity > 0;
      const tint = g.createLinearGradient(0, below ? VIEW.height : 0, 0, below ? VIEW.height * 0.4 : VIEW.height * 0.6);
      tint.addColorStop(0, `rgba(112,40,160,${a})`);
      tint.addColorStop(1, 'rgba(112,40,160,0)');
      g.fillStyle = tint;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawVignette() {
    const v = g.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.34, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(2,4,12,0.5)');
    g.fillStyle = v;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  /** Paint the whole frame for `game` in its mode; `best` is the best score kept so far. */
  function draw(game, mouse, best) {
    // Canvas state is shared between the world, HUD and cards: start every frame clean.
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const shake = game.run.shake;
    const cam = {
      x: game.camera.x + (shake > 0 ? Math.sin(game.run.elapsed * 73) * shake * 7 : 0),
      y: game.camera.y + (shake > 0 ? Math.cos(game.run.elapsed * 91) * shake * 5 : 0),
    };
    drawSky(game, cam);
    drawCaveBackdrop(game, cam);
    drawTiles(game, cam, game.run.elapsed);
    drawLights(game, cam, game.run.elapsed);
    drawCores(game, cam, game.run.elapsed);
    drawMotes(game, cam, game.run.elapsed);
    drawPlayer(game, cam, game.run.elapsed);
    drawSurge(game, cam, game.run.elapsed);
    game.particles.draw(g, cam, game.run.elapsed);
    drawAim(game, mouse, cam);
    drawFlash(game);
    drawVignette();

    if (game.run.mode === MODE_TITLE) {
      drawTitle(game, best);
    } else {
      drawHud(game, best);
      if (game.run.mode === MODE_PAUSED || game.run.mode === MODE_WON || game.run.mode === MODE_LOST) drawCardOverlay(game, best);
    }
  }

  return { draw };
}
