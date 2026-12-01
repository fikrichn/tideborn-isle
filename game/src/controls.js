// controls.js — keyboard and mouse, translated into the plain input object
// the simulation consumes. DOM lives here and in boot.js only; the sim never
// sees an event.

export function createControls(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clickedAt: null };
  const queue = { craft: null, eat: null, attack: false, placeAt: null, anyKey: false };

  const KEYMAP_CRAFT = { Digit1: 'campfire', Digit2: 'shelter', Digit3: 'spear', Digit4: 'torch' };

  window.addEventListener('keydown', (e) => {
    queue.anyKey = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (KEYMAP_CRAFT[e.code]) queue.craft = KEYMAP_CRAFT[e.code];
    if (e.code === 'Digit5') queue.eat = 'berry';
    if (e.code === 'Digit6') queue.eat = 'fish';
    if (e.code === 'KeyP' || e.code === 'Escape') queue.pause = true;
    if (e.code === 'Space') queue.confirm = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener('pointermove', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clickedAt = p;
    queue.confirm = true;
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  // Read (and clear) the one-shot actions queued since the last frame.
  function takeQueued() {
    const q = { ...queue };
    queue.craft = null;
    queue.eat = null;
    queue.attack = false;
    queue.placeAt = null;
    queue.pause = false;
    queue.confirm = false;
    queue.anyKey = false;
    mouse.clickedAt = null;
    return q;
  }

  return { keys, mouse, takeQueued };
}

// Movement axes from the held keys, each -1..1.
export function moveAxes(keys) {
  const mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
    - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
    - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  return { mx, my };
}

export function gatherHeld(keys, mouse) {
  return keys.has('KeyE') || mouse.down;
}
