// stage.js — poses the game for its screenshots.
//
// The screenshots are real renders of the game's own code: open the game
// with ?shot=day|build|night|dawn&seed=N and this module builds a world,
// walks the castaway into a truthful mid-game moment (real inventory, real
// buildings, real creatures), and boot renders it. window.__shotReady is
// set once the scene is on screen, which is what the screenshot script
// waits for.

import { createWorld, shoreFactor, computeScore } from './sim.js';
import { NODE_DEFS } from './defs.js';

function findNode(state, kind, lo, hi) {
  return state.nodes.find((n) => {
    const f = shoreFactor(n.x, n.y);
    return n.kind === kind && f >= lo && f <= hi;
  });
}

function stock(state, inv) {
  Object.assign(state.inv, inv);
}

export function stageShotIfRequested(seed) {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  const state = createWorld(seed);
  const p = state.player;

  if (shot === 'day') {
    // Mid-morning: chopping a palm beside the camp and the shelter, a crab
    // watching from the sand. The cover shot.
    const palm = findNode(state, 'palm', 0.3, 0.62) ?? state.nodes[0];
    p.x = palm.x - 34;
    p.y = palm.y + 16;
    p.face = Math.atan2(palm.y - p.y, palm.x - p.x);
    state.clock = 0.2;
    state.buildings.push({ kind: 'shelter', x: palm.x - 118, y: palm.y - 58 });
    state.buildings.push({ kind: 'campfire', x: palm.x - 62, y: palm.y + 44 });
    state.stats.built = 2;
    state.stats.gathered = 23;
    state.stats.kills = 1;
    stock(state, { wood: 6, stone: 3, fibre: 4, berry: 3, fish: 0 });
    p.hp = 88;
    p.hunger = 67;
    state.gatherNode = palm;
    state.gatherT = NODE_DEFS.palm.channel * 0.55;
    const crab = state.foes.find((f) => f.kind === 'crab');
    if (crab) { crab.x = palm.x + 128; crab.y = palm.y + 54; }
    state.banner = { text: '', t: 0 };
  } else if (shot === 'build') {
    // Placing a campfire next to the finished shelter: build ghost showing,
    // close enough to the castaway that the placement reads at a glance.
    const palm = findNode(state, 'palm', 0.3, 0.62) ?? state.nodes[0];
    state.clock = 0.3;
    state.buildings.push({ kind: 'shelter', x: palm.x - 104, y: palm.y - 66 });
    state.stats.built = 1;
    state.stats.gathered = 31;
    p.x = palm.x - 26;
    p.y = palm.y + 44;
    p.face = 0.5;
    stock(state, { wood: 9, stone: 5, fibre: 6, berry: 2, fish: 1 });
    p.hp = 94;
    p.hunger = 78;
    state.buildMode = 'campfire';
    state.banner = { text: '', t: 0 };
    state.shotGhost = { x: palm.x + 52, y: palm.y + 52 };
  } else if (shot === 'night') {
    // Deep night at the fire: torch in hand, two stalkers at the light's edge.
    const palm = findNode(state, 'palm', 0.3, 0.6) ?? state.nodes[0];
    state.clock = 0.78;
    p.x = palm.x;
    p.y = palm.y + 30;
    p.face = -0.7;
    state.buildings.push({ kind: 'campfire', x: palm.x + 52, y: palm.y + 8 });
    state.buildings.push({ kind: 'shelter', x: palm.x - 88, y: palm.y - 40 });
    state.stats.built = 2;
    state.stats.gathered = 29;
    state.stats.kills = 2;
    state.stats.eaten = 1;
    state.gear.torch = true;
    state.gear.spear = true;
    stock(state, { wood: 4, stone: 1, fibre: 2, berry: 1, fish: 2 });
    p.hp = 73;
    p.hunger = 49;
    const rngState = { kind: 'stalker', hp: 46, face: 2.6, wanderT: 1, hitT: 0, biteT: 0, seedPhase: 1.3, tx: 0, ty: 0 };
    state.foes = state.foes.filter((f) => f.kind !== 'crab');
    state.foes.push({ ...rngState, x: palm.x + 178, y: palm.y - 66 });
    state.foes.push({ ...rngState, x: palm.x - 168, y: palm.y + 96, seedPhase: 4.1 });
    state.banner = { text: '', t: 0 };
  } else if (shot === 'dawn') {
    // Dawn of Day 2: fishing the ripples at the water's edge.
    const ripple = findNode(state, 'ripple', 0.9, 1.05) ?? state.nodes[state.nodes.length - 1];
    state.day = 2;
    state.clock = 0.035;
    p.x = ripple.x + (ripple.x > 1200 ? -34 : 34);
    p.y = ripple.y + (ripple.y > 800 ? -20 : 20);
    // Stand on the sand, facing the water.
    p.face = Math.atan2(ripple.y - p.y, ripple.x - p.x);
    // The camp sits inland from the fishing spot, toward the island's heart —
    // never out on the water, whichever beach the ripple is on.
    const inw = Math.atan2(800 - p.y, 1200 - p.x);
    const campX = p.x + Math.cos(inw) * 120;
    const campY = p.y + Math.sin(inw) * 120;
    state.buildings.push({ kind: 'shelter', x: campX + Math.cos(inw + 0.7) * 52, y: campY + Math.sin(inw + 0.7) * 52 });
    state.buildings.push({ kind: 'campfire', x: campX, y: campY });
    state.stats.built = 2;
    state.stats.gathered = 38;
    state.stats.eaten = 2;
    stock(state, { wood: 3, stone: 2, fibre: 1, berry: 0, fish: 1 });
    p.hp = 81;
    p.hunger = 58;
    state.gatherNode = ripple;
    state.gatherT = NODE_DEFS.ripple.channel * 0.5;
    state.banner = { text: 'Day 2', t: 3 };
  } else {
    return null;
  }
  // The staged moment is mid-game, so the score on the HUD is the real one
  // the simulation would have computed from these stats.
  state.score = computeScore(state);
  return { state, shot };
}
