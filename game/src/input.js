// Keyboard and pointer input. Held keys walk and jump; held mouse buttons mine and build; the
// pointer aims at a tile. One-shot presses are queued as bit flags for the loop to take.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, digHeld: false, placeHeld: false };
  let actions = 0;
  let slot = -1;

  function aim(event) {
    const box = canvas.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) return;
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
  }

  window.addEventListener('keydown', (event) => {
    if (!event.repeat) {
      if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
      if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
      if (event.code === 'KeyR') actions |= ACTION_RESTART;
      if (event.code === 'KeyM') actions |= ACTION_MUTE;
      if (/^Digit[1-3]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    }
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.digHeld = false;
    mouse.placeHeld = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', aim);
  canvas.addEventListener('pointerdown', (event) => {
    aim(event);
    if (event.button === 0) mouse.digHeld = true;
    if (event.button === 2) mouse.placeHeld = true;
    actions |= ACTION_CONFIRM;
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // A synthetic pointer may not be capturable; the window listeners still release it.
      }
    }
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) mouse.digHeld = false;
    if (event.button === 2) mouse.placeHeld = false;
  });
  window.addEventListener('pointercancel', () => {
    mouse.digHeld = false;
    mouse.placeHeld = false;
  });

  return {
    mouse,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    clearClicks() {
      mouse.digHeld = false;
      mouse.placeHeld = false;
    },
  };
}
