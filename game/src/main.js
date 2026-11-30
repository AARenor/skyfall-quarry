// Boot and the one loop. The title waits for a key or click; play advances in fixed 1/60 s steps
// with the mouse as the aim; the HUD and the cards tell the rest. ?seed=N fixes the world, and
// ?shot=cover|mine|flip|island|win stages a deterministic scene, paints it twice and sets
// window.__shotReady for a screenshot harness.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { sfx, unlockAudio } from './audio.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

let best = readBest();
let runSeed = seed;

function unlock() {
  unlockAudio();
}

window.addEventListener('pointerdown', unlock, { passive: true });
window.addEventListener('keydown', unlock);

function beginRun() {
  game.reset(runSeed);
  game.run.mode = MODE_PLAY;
  game.follow(1);
  sfx.start();
  runSeed = (Math.imul(runSeed, 1664525) + 1013904223) >>> 0;
}

function finishRun() {
  if (game.run.mode === MODE_WON && game.run.score > best) {
    best = game.run.score;
    writeBest(best);
  }
}

function runShot(name) {
  const staged = stageShot(name, game);
  const mouse = staged.mouse ?? { x: VIEW.width / 2, y: VIEW.height / 2 };
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      window.__skyfall = { game, renderer };
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  let accumulator = 0;
  let last = performance.now();
  // The title's background is a real world seen from the sky, framed for the wordmark.
  game.scenicCamera();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) sfx.mute();
    const { run } = game;
    if (actions & ACTION_RESTART && run.mode !== MODE_TITLE) {
      game.reset(runSeed);
      run.mode = MODE_PLAY;
      game.follow(1);
      input.clearClicks();
      runSeed = (Math.imul(runSeed, 1664525) + 1013904223) >>> 0;
      sfx.start();
    } else if (actions & ACTION_CONFIRM) {
      if (run.mode === MODE_TITLE) {
        beginRun();
        input.clearClicks();
      } else if (run.mode === MODE_WON || run.mode === MODE_LOST) {
        beginRun();
        input.clearClicks();
      } else if (run.mode === MODE_PAUSED) {
        run.mode = MODE_PLAY;
        input.clearClicks();
      }
    } else if (actions & ACTION_PAUSE) {
      if (run.mode === MODE_PLAY) run.mode = MODE_PAUSED;
      else if (run.mode === MODE_PAUSED) run.mode = MODE_PLAY;
    }

    while (accumulator >= STEP) {
      const before = run.mode;
      game.step(STEP, {
        move: input.move(),
        jump: input.jump(),
        slot: input.takeSlot(),
        dig: input.mouse.digHeld,
        place: input.mouse.placeHeld,
        mouse: input.mouse,
      });
      if (before === MODE_PLAY && run.mode !== MODE_PLAY) finishRun();
      accumulator -= STEP;
    }
    renderer.draw(game, input.mouse, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  window.addEventListener('blur', () => {
    if (game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
    input.clearClicks();
  });
  requestAnimationFrame(frame);
}

window.__skyfall = { game, renderer, start: beginRun };

if (shot) runShot(shot);
else runGame();
