// Small square particles, all drawn in the same pixel language as the world: chips when a block
// breaks, sparks from ore, drifting motes in the sky and a radial storm when gravity turns over.
import { createRandom } from './random.js';

export function createParticles(seed) {
  const random = createRandom(seed >>> 0);
  const list = [];

  function add(particle) {
    if (list.length > 420) list.shift();
    list.push(particle);
  }

  function spawn(x, y, opts = {}) {
    const life = opts.life ?? 0.6 + random() * 0.5;
    add({
      x,
      y,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? 0,
      life,
      maxLife: life,
      size: opts.size ?? 3,
      color: opts.color ?? '#ffffff',
      glow: opts.glow ?? false,
      gravity: opts.gravity ?? 0,
      drag: opts.drag ?? 0.9,
      shape: opts.shape ?? 'rect',
      spin: opts.spin ?? 0,
      seed: random() * 6.28,
    });
  }

  function block(x, y, color, count = 9, power = 1) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const s = (0.8 + random() * 2.6) * power;
      spawn(x, y, {
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 0.6,
        life: 0.28 + random() * 0.5,
        size: 2 + Math.floor(random() * 3),
        color,
        gravity: 0.9,
        glow: random() < 0.2,
      });
    }
  }

  function spark(x, y, color, count = 8, speed = 2.4) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      spawn(x, y, {
        vx: Math.cos(a) * speed * (0.3 + random()),
        vy: Math.sin(a) * speed * (0.3 + random()),
        life: 0.5 + random() * 0.9,
        size: 2 + Math.floor(random() * 3),
        color,
        glow: true,
        drag: 0.94,
      });
    }
  }

  function ring(x, y, color, count = 26, speed = 5) {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + random() * 0.1;
      spawn(x, y, {
        vx: Math.cos(a) * speed * (0.6 + random() * 0.7),
        vy: Math.sin(a) * speed * (0.6 + random() * 0.7),
        life: 0.8 + random() * 0.8,
        size: 2 + Math.floor(random() * 3),
        color,
        glow: true,
        drag: 0.965,
      });
    }
  }

  function flipBurst(x, y) {
    ring(x, y, '#9df9ff', 34, 6);
    ring(x, y, '#d9b6ff', 24, 3.4);
    for (let i = 0; i < 24; i += 1) {
      spawn(x + (random() - 0.5) * 2, y + (random() - 0.5) * 3, {
        vx: (random() - 0.5) * 1.6,
        vy: (random() - 0.5) * 2,
        life: 1.2 + random() * 1.2,
        size: 2 + Math.floor(random() * 3),
        color: random() < 0.5 ? '#ffffff' : '#8ff7ff',
        glow: true,
        drag: 0.985,
      });
    }
  }

  function mote(x, y) {
    spawn(x, y, {
      vx: -0.3 + random() * 0.6,
      vy: -0.25 + random() * 0.5,
      life: 2.5 + random() * 2.5,
      size: 1 + Math.floor(random() * 2),
      color: random() < 0.3 ? '#ffe9a8' : '#b9f6ff',
      glow: true,
      drag: 0.999,
    });
  }

  function update(dt, gravity) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      p.vy += gravity * 22 * p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function draw(g, camera, time) {
    for (const p of list) {
      const sx = Math.round(p.x * 32 - camera.x);
      const sy = Math.round(p.y * 32 - camera.y);
      if (sx < -24 || sy < -24 || sx > 1304 || sy > 744) continue;
      const k = Math.max(0, Math.min(1, p.life / p.maxLife));
      g.globalAlpha = p.glow ? k * 0.95 : k * 0.9;
      g.fillStyle = p.color;
      if (p.shape === 'rect') {
        const s = Math.max(1, Math.round(p.size * (p.glow ? 1 : 0.6 + k * 0.5)));
        g.fillRect(sx - (s >> 1), sy - (s >> 1), s, s);
      } else {
        g.fillRect(sx, sy, 2, 6);
      }
    }
    g.globalAlpha = 1;
  }

  function sparkBurst(x, y, head, tail, count = 22, speed = 6) {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + random() * 0.25;
      const s = speed * (0.5 + random() * 0.9);
      spawn(x, y, {
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.6 + random() * 0.9,
        size: 2 + Math.floor(random() * 3),
        color: i % 3 === 0 ? tail : head,
        glow: true,
        drag: 0.9,
      });
    }
  }

  return { list, spawn, block, spark, ring, flipBurst, mote, sparkBurst, update, draw, clear: () => list.splice(0) };
}
