// boot.js — wires the simulation, controls, view and sound together and
// runs the frame loop. Owns the screen flow (title → playing ⇄ paused →
// end), translates DOM input into the sim's plain input object, and drains
// the sim's event list into sounds.

import { createWorld, stepWorld, shoreFactor, canAfford } from './sim.js';
import { RECIPES } from './defs.js';
import { createControls, moveAxes, gatherHeld } from './controls.js';
import { drawScene, drawTitle, drawEnd, drawPaused, cameraFor, VIEW_W, VIEW_H } from './view.js';
import { playSound, unlockAudio } from './sound.js';
import { stageShotIfRequested } from './stage.js';
import { seedFromString } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const baseSeed = seedParam === null ? 7 : (/^\d+$/.test(seedParam) ? Number(seedParam) : seedFromString(seedParam));

const staged = stageShotIfRequested(baseSeed);
let state = staged ? staged.state : createWorld(baseSeed);
let flow = staged ? 'shot' : 'title';
let runCount = 0;
let lastCam = { x: 0, y: 0 };
let shotReadyAt = 0;

const controls = createControls(canvas);

function mouseWorld() {
  return {
    x: controls.mouse.x + lastCam.x,
    y: controls.mouse.y + lastCam.y,
  };
}

function buildGhost() {
  if (!state.buildMode) return null;
  const at = staged && state.shotGhost ? state.shotGhost : mouseWorld();
  const recipe = RECIPES.find((r) => r.id === state.buildMode);
  const valid = recipe && canAfford(state, recipe) && shoreFactor(at.x, at.y) < 0.9
    && state.buildings.every((b) => Math.hypot(at.x - b.x, at.y - b.y) > 56)
    && Math.hypot(at.x - state.player.x, at.y - state.player.y) < 190;
  return { kind: state.buildMode, x: at.x, y: at.y, valid: Boolean(valid) };
}

function hintText() {
  if (state.buildMode) {
    const recipe = RECIPES.find((r) => r.id === state.buildMode);
    return canAfford(state, recipe)
      ? `Placing the ${recipe.name.toLowerCase()} — click a clear spot near you · Esc cancels`
      : `Not enough for a ${recipe.name.toLowerCase()} yet — gather more · Esc cancels`;
  }
  if (state.gatherNode) return state.gatherNode.kind === 'ripple' ? 'Fishing…' : 'Gathering…';
  if (state.clock >= 0.58 && !state.gear.torch
    && !state.buildings.some((b) => b.kind === 'campfire')) {
    return 'Dark, and you have no fire. Craft a campfire (1) or a torch (4).';
  }
  return '';
}

function restart() {
  runCount += 1;
  state = createWorld(baseSeed + runCount * 7919);
  flow = 'playing';
}

let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  const q = controls.takeQueued();
  if (q.anyKey || controls.mouse.down) unlockAudio();

  if (flow === 'shot') {
    // A staged screenshot scene: keep the water and flames alive, freeze play.
    state.time += dt;
    const ghost = state.buildMode ? buildGhost() : null;
    drawScene(ctx, state, { buildGhost: ghost, hint: '' });
    if (!shotReadyAt) shotReadyAt = ts;
    if (ts - shotReadyAt > 500) window.__shotReady = true;
    return;
  }

  if (flow === 'title') {
    state.time += dt * 0.25; // gentle idle water behind the title
    drawTitle(ctx, state);
    if (q.confirm) flow = 'playing';
    return;
  }

  if (flow === 'end') {
    drawEnd(ctx, state);
    if (q.confirm) restart();
    return;
  }

  if (q.pause) {
    if (state.buildMode) state.buildMode = null;
    else flow = flow === 'paused' ? 'playing' : 'paused';
  }
  if (flow === 'paused') {
    drawPaused(ctx, state);
    return;
  }

  // Playing: assemble the sim input for this frame.
  const { mx, my } = moveAxes(controls.keys);
  const mw = mouseWorld();
  const input = {
    mx, my,
    gather: gatherHeld(controls.keys, controls.mouse) && !state.buildMode,
    faceAngle: Math.atan2(mw.y - state.player.y, mw.x - state.player.x),
    attack: false,
    craft: q.craft,
    eat: q.eat,
    placeAt: null,
  };
  if (lastClick) {
    if (state.buildMode) input.placeAt = lastClick;
    else input.attack = true;
    lastClick = null;
  }

  stepWorld(state, input, dt);
  for (const ev of state.events.splice(0)) playSound(ev);
  lastCam = drawScene(ctx, state, { buildGhost: buildGhost(), hint: hintText() });
  if (state.status !== 'playing') flow = 'end';
}

// Clicks are captured here (not via controls' queue) so a click means
// "place" in build mode and "attack" otherwise, in world coordinates.
let lastClick = null;
canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  lastClick = {
    x: ((e.clientX - rect.left) / rect.width) * VIEW_W + lastCam.x,
    y: ((e.clientY - rect.top) / rect.height) * VIEW_H + lastCam.y,
  };
});

// Handy for play-tests and screenshots: the live game, inspectable.
window.__game = {
  get state() { return state; },
  get flow() { return flow; },
};

requestAnimationFrame(frame);
