// The quarry hand: a small box that walks, leaps away from whatever floor gravity gives it, and
// is stopped by solid blocks on each axis. The same body works upright on the ground and
// upside-down on the underside of a sky island.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    onGround: false,
    facing: 1,
    jumpHeld: false,
    coyote: 0,
  };

  function place(x, y) {
    body.x = x;
    body.y = y;
    body.vx = 0;
    body.vy = 0;
    body.onGround = false;
  }

  /** Put the body in the middle of column x, standing on top of it. */
  function spawn(x, top) {
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = top - PLAYER.height - 0.001;
    body.vx = 0;
    body.vy = 0;
    body.facing = 1;
    body.onGround = true;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    }
    return false;
  }

  /** Advance one step with `move` (-1, 0, 1), jumping away from the current floor. */
  function update(dt, move, jump, gravity) {
    const g = gravity;
    body.vx = move * PLAYER.speed;
    if (move !== 0) body.facing = move;

    if (jump && !body.jumpHeld && (body.onGround || body.coyote > 0)) {
      body.vy = -g * PLAYER.jump;
      body.onGround = false;
      body.coyote = 0;
    }
    body.jumpHeld = jump;
    body.coyote = body.onGround ? PLAYER.coyote : Math.max(0, body.coyote - dt);
    body.vy = Math.max(-PLAYER.maxFall, Math.min(PLAYER.maxFall, body.vy + g * PLAYER.gravity * dt));

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else if (!blocked(nx, body.y - g * 0.12)) {
      // A one-pixel step-up over a lip makes walking cave floors and bridges forgiving.
      body.x = nx;
      body.y -= g * 0.12;
    } else body.vx = 0;

    const oldY = body.y;
    const ny = body.y + body.vy * dt;
    let grounded = false;
    if (!blocked(body.x, ny)) {
      body.y = ny;
    } else {
      if (body.vy * g > 0) {
        // Landing: snap the leading edge to the blocking face, whichever way is down.
        if (g > 0) body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
        else body.y = Math.floor(ny) + 1.0;
        grounded = true;
      } else {
        body.y = oldY;
      }
      body.vy = 0;
    }
    body.onGround = grounded;
    if (blocked(body.x, body.y)) body.y = oldY;

    return body.onGround;
  }

  /** Whether a cell is within the hand's reach of the body's middle. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the body (no building inside yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  /** Whether a world point is close enough to be picked up. */
  function touches(x, y, radius = 0.62) {
    const cx = body.x + PLAYER.width / 2;
    const cy = body.y + PLAYER.height / 2;
    return Math.abs(x + 0.5 - cx) < PLAYER.width / 2 + radius && Math.abs(y + 0.5 - cy) < PLAYER.height / 2 + radius;
  }

  return { body, place, spawn, blocked, update, reaches, overlaps, touches };
}
