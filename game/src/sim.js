// sim.js — the whole simulation of Tideborn Isle, with no DOM in it.
//
// createWorld(seed) grows an island; stepWorld(state, input, dt) advances it.
// Input is a plain object the caller fills in each frame:
//   { mx, my }        movement, each -1..1
//   { gather }        true while the gather key/mouse is held
//   { faceAngle }     where the castaway looks (radians) when not moving
//   { attack }        true on the frame an attack starts
//   { craft }         a recipe id to craft, or null
//   { placeAt }       {x, y} world point to set a building down, or null
//   { eat }           'berry' | 'fish' | null
// The sim reports sounds and happenings by pushing strings onto state.events;
// the caller drains that list every frame (the browser plays sounds, a
// headless test just counts them).

import { makeRng, randRange } from './rng.js';
import {
  WORLD_W, WORLD_H, ISLAND_CX, ISLAND_CY, ISLAND_RX, ISLAND_RY,
  CYCLE_SECONDS, START_FRACTION, WIN_DAY,
  PLAYER_SPEED, PLAYER_RADIUS, MAX_HP, MAX_HUNGER, HUNGER_DRAIN,
  STARVE_HP_DRAIN, FIRE_HEAL, FIRE_REST_RADIUS, REACH,
  ATTACK_RANGE, ATTACK_COOLDOWN, FIST_DAMAGE, SPEAR_DAMAGE,
  BERRY_FOOD, FISH_FOOD, NODE_DEFS, RECIPES, CRAB, STALKER, STALKERS_PER_NIGHT,
} from './defs.js';

// How far out a point sits, as a shore factor: 0 at the island's heart,
// ~0.78 where the sand starts, 1.0 at the waterline of the island ellipse.
export function shoreFactor(x, y) {
  const dx = (x - ISLAND_CX) / ISLAND_RX;
  const dy = (y - ISLAND_CY) / ISLAND_RY;
  return Math.sqrt(dx * dx + dy * dy);
}

export function isLand(x, y) {
  return shoreFactor(x, y) < 0.99;
}

// Daylight as 0..1 from the clock fraction: full day at noon, none at night.
export function daylight(clock) {
  if (clock < 0.05) return 0.25 + (clock / 0.05) * 0.75;         // dawn
  if (clock < 0.48) return 1;                                    // day
  if (clock < 0.58) return 1 - ((clock - 0.48) / 0.1) * 0.92;    // dusk
  return 0.08;                                                   // night
}

export function phaseName(clock) {
  if (clock < 0.05) return 'Dawn';
  if (clock < 0.48) return 'Day';
  if (clock < 0.58) return 'Dusk';
  return 'Night';
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng: makeRng(seed ^ 0x85eb), // creature wander dice, kept separate from layout
    status: 'playing', // 'playing' | 'dead' | 'won'
    time: 0,
    clock: START_FRACTION,
    day: 1,
    player: {
      x: ISLAND_CX, y: ISLAND_CY + 190, hp: MAX_HP, hunger: MAX_HUNGER,
      face: -Math.PI / 2, swingT: 0, hurtT: 0, attackT: 0,
    },
    inv: { wood: 0, stone: 0, fibre: 0, berry: 0, fish: 0 },
    gear: { spear: false, torch: false },
    buildings: [],
    nodes: [],
    foes: [],
    stats: { gathered: 0, kills: 0, built: 0, eaten: 0 },
    score: 0,
    events: [],
    gatherNode: null,
    gatherT: 0,
    buildMode: null,
    banner: { text: 'Day 1 — gather, build, eat.', t: 4 },
    nightCount: 0,
    endStats: null,
  };

  // Scatter resource nodes by zone: palms and tufts in the grass, boulders
  // anywhere inland, berry bushes near the sand line, fishing ripples just
  // off the beach where the water turns shallow.
  const scatter = (kind, count, lo, hi) => {
    for (let i = 0; i < count; i++) {
      for (let tries = 0; tries < 40; tries++) {
        const a = rng() * Math.PI * 2;
        const f = randRange(rng, lo, hi);
        const x = ISLAND_CX + Math.cos(a) * ISLAND_RX * f;
        const y = ISLAND_CY + Math.sin(a) * ISLAND_RY * f;
        if (x < 40 || y < 40 || x > WORLD_W - 40 || y > WORLD_H - 40) continue;
        if (state.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 64)) continue;
        state.nodes.push({ kind, x, y, charges: NODE_DEFS[kind].charges, coolT: 0, regrowT: 0, sway: rng() * 6.28 });
        break;
      }
    }
  };
  scatter('palm', 15, 0.1, 0.72);
  scatter('boulder', 9, 0.08, 0.8);
  scatter('bush', 8, 0.55, 0.85);
  scatter('tuft', 12, 0.15, 0.8);
  scatter('ripple', 7, 0.97, 1.03);

  // Crabs own the beach from the start; stalkers arrive with the dark.
  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2;
    const f = randRange(rng, 0.8, 0.93);
    state.foes.push(makeFoe('crab',
      ISLAND_CX + Math.cos(a) * ISLAND_RX * f,
      ISLAND_CY + Math.sin(a) * ISLAND_RY * f, rng));
  }
  return state;
}

export function makeFoe(kind, x, y, rng) {
  return {
    kind, x, y, hp: kind === 'crab' ? 30 : 46,
    face: rng() * Math.PI * 2, wanderT: randRange(rng, 0.5, 2.5),
    tx: x, ty: y, hitT: 0, biteT: 0, seedPhase: rng() * 6.28,
  };
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clampToShore(state) {
  const p = state.player;
  const f = shoreFactor(p.x, p.y);
  if (f > 0.965) {
    // Slide back toward the island heart along the ellipse gradient.
    p.x = ISLAND_CX + (p.x - ISLAND_CX) * (0.965 / f);
    p.y = ISLAND_CY + (p.y - ISLAND_CY) * (0.965 / f);
  }
  p.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_W - PLAYER_RADIUS, p.x));
  p.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_H - PLAYER_RADIUS, p.y));
}

function nearestNode(state, kinds) {
  const p = state.player;
  let best = null;
  let bestD = REACH + 26;
  for (const n of state.nodes) {
    if (kinds && !kinds.includes(n.kind)) continue;
    if (n.charges <= 0 || n.coolT > 0) continue;
    const d = dist(p.x, p.y, n.x, n.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function computeScore(state) {
  const s = state.stats;
  return s.gathered * 10 + s.kills * 35 + s.built * 120 + (state.day - 1) * 150
    + Math.floor(state.player.hp) + (state.status === 'won' ? 500 : 0);
}

export function stepWorld(state, input, dt) {
  if (state.status !== 'playing') return state;
  const p = state.player;
  state.time += dt;

  // --- the clock -------------------------------------------------------------
  const prevClock = state.clock;
  state.clock += dt / CYCLE_SECONDS;
  if (state.clock >= 1) {
    state.clock -= 1;
    state.day += 1;
    state.banner = { text: `Day ${state.day}`, t: 3 };
    state.events.push('dawn');
    if (state.day >= WIN_DAY && state.buildings.some((b) => b.kind === 'shelter')) {
      state.status = 'won';
      state.score = computeScore(state);
      state.endStats = { ...state.stats, day: state.day, hp: Math.round(p.hp) };
      return state;
    }
  }
  if (prevClock < 0.58 && state.clock >= 0.58) {
    state.banner = { text: 'Night falls. Stay near the light.', t: 3.5 };
    state.events.push('nightfall');
    if (state.nightCount < state.day) {
      state.nightCount = state.day;
      const rng = makeRng(state.seed * 31 + state.day * 101);
      for (let i = 0; i < STALKERS_PER_NIGHT; i++) {
        // Stalkers slip out of the treeline, well away from the castaway.
        for (let tries = 0; tries < 30; tries++) {
          const a = rng() * Math.PI * 2;
          const f = randRange(rng, 0.3, 0.7);
          const x = ISLAND_CX + Math.cos(a) * ISLAND_RX * f;
          const y = ISLAND_CY + Math.sin(a) * ISLAND_RY * f;
          if (dist(x, y, p.x, p.y) > 420) { state.foes.push(makeFoe('stalker', x, y, rng)); break; }
        }
      }
    }
  }
  if (prevClock > 0.5 && state.clock < prevClock && state.clock < 0.1) {
    // Dawn: whatever stalkers are left melt back into the trees.
    state.foes = state.foes.filter((f) => f.kind !== 'stalker');
  }
  if (state.banner.t > 0) state.banner.t -= dt;

  // --- movement ---------------------------------------------------------------
  const mvx = input.mx || 0;
  const mvy = input.my || 0;
  const mlen = Math.hypot(mvx, mvy);
  if (mlen > 0.01) {
    p.x += (mvx / Math.max(1, mlen)) * PLAYER_SPEED * dt;
    p.y += (mvy / Math.max(1, mlen)) * PLAYER_SPEED * dt;
    p.face = Math.atan2(mvy, mvx);
  } else if (typeof input.faceAngle === 'number') {
    p.face = input.faceAngle;
  }
  clampToShore(state);

  // --- needs -------------------------------------------------------------------
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) p.hp -= STARVE_HP_DRAIN * dt;
  const byFire = state.buildings.some(
    (b) => b.kind === 'campfire' && dist(p.x, p.y, b.x, b.y) < FIRE_REST_RADIUS);
  if (byFire && p.hp > 0) p.hp = Math.min(MAX_HP, p.hp + FIRE_HEAL * dt);
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.swingT > 0) p.swingT -= dt;
  if (p.attackT > 0) p.attackT -= dt;
  if (p.hp <= 0) {
    p.hp = 0;
    state.status = 'dead';
    state.score = computeScore(state);
    state.endStats = { ...state.stats, day: state.day, hp: 0 };
    state.events.push('died');
    return state;
  }

  // --- gathering -----------------------------------------------------------------
  for (const n of state.nodes) {
    if (n.coolT > 0) n.coolT -= dt;
    if (n.regrowT > 0) {
      n.regrowT -= dt;
      if (n.regrowT <= 0 && n.kind === 'bush') n.charges = NODE_DEFS.bush.charges;
    }
  }
  const target = input.gather ? nearestNode(state) : null;
  if (target) {
    if (state.gatherNode !== target) { state.gatherNode = target; state.gatherT = 0; }
    state.gatherT += dt;
    const def = NODE_DEFS[target.kind];
    if (state.gatherT >= def.channel) {
      state.gatherT = 0;
      target.charges -= 1;
      if (target.kind === 'ripple') target.coolT = def.cooldown;
      if (target.charges <= 0 && target.kind === 'bush') target.regrowT = def.regrow;
      state.inv[def.item] += def.amount;
      state.stats.gathered += def.amount;
      state.events.push(def.sound, 'pickup');
    }
  } else {
    state.gatherNode = null;
    state.gatherT = 0;
  }

  handleCraft(state, input);
  handleEat(state, input);
  handleAttack(state, input);
  stepFoes(state, dt);

  state.score = computeScore(state);
  return state;
}

export function canAfford(state, recipe) {
  return Object.entries(recipe.cost).every(([item, n]) => state.inv[item] >= n);
}

function payCost(state, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) state.inv[item] -= n;
}

// Crafting: gear is made on the spot; buildings enter build mode and are
// paid for when they are set down at a valid spot.
function handleCraft(state, input) {
  if (input.craft) {
    const recipe = RECIPES.find((r) => r.id === input.craft);
    if (recipe) {
      if (!recipe.placed) {
        if (!state.gear[recipe.id] && canAfford(state, recipe)) {
          payCost(state, recipe);
          state.gear[recipe.id] = true;
          state.events.push('craft');
        }
      } else {
        state.buildMode = state.buildMode === recipe.id ? null : recipe.id;
      }
    }
  }
  if (input.placeAt && state.buildMode) {
    const recipe = RECIPES.find((r) => r.id === state.buildMode);
    const { x, y } = input.placeAt;
    const valid = recipe && canAfford(state, recipe) && shoreFactor(x, y) < 0.9
      && state.buildings.every((b) => dist(x, y, b.x, b.y) > 56)
      && dist(x, y, state.player.x, state.player.y) < 190;
    if (valid) {
      payCost(state, recipe);
      state.buildings.push({ kind: recipe.id, x, y });
      state.stats.built += 1;
      state.buildMode = null;
      state.events.push('build');
      if (recipe.id === 'shelter') {
        state.banner = { text: 'A roof! Now live to see Day 3 dawn.', t: 3.5 };
      }
    }
  }
}

function handleEat(state, input) {
  if (!input.eat) return;
  const p = state.player;
  if (p.hunger >= MAX_HUNGER - 1) return;
  if (input.eat === 'berry' && state.inv.berry > 0) {
    state.inv.berry -= 1;
    p.hunger = Math.min(MAX_HUNGER, p.hunger + BERRY_FOOD);
  } else if (input.eat === 'fish' && state.inv.fish > 0) {
    state.inv.fish -= 1;
    p.hunger = Math.min(MAX_HUNGER, p.hunger + FISH_FOOD);
  } else {
    return;
  }
  state.stats.eaten += 1;
  state.events.push('eat');
}

// One swing: anything hostile inside the reach arc takes the hit and is
// knocked back; a spear reaches the same arc for much more damage.
function handleAttack(state, input) {
  const p = state.player;
  if (!input.attack || p.attackT > 0) return;
  p.attackT = ATTACK_COOLDOWN;
  p.swingT = 0.18;
  state.events.push('swing');
  const damage = state.gear.spear ? SPEAR_DAMAGE : FIST_DAMAGE;
  for (const f of state.foes) {
    const d = dist(p.x, p.y, f.x, f.y);
    if (d > ATTACK_RANGE + 18) continue;
    const ang = Math.atan2(f.y - p.y, f.x - p.x);
    let diff = Math.abs(ang - p.face) % (Math.PI * 2);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.25) continue;
    f.hp -= damage;
    f.hitT = 0.25;
    f.x += Math.cos(ang) * 16;
    f.y += Math.sin(ang) * 16;
    state.events.push('hit');
  }
  const before = state.foes.length;
  state.foes = state.foes.filter((f) => f.hp > 0);
  const kills = before - state.foes.length;
  if (kills > 0) {
    state.stats.kills += kills;
    state.events.push('kill');
  }
}

// Creature behaviour. Crabs wander the beach and snap at anything close.
// Stalkers hunt at night but will not cross into firelight or torchlight:
// inside the light they slow, shy away, and their bites stop.
function stepFoes(state, dt) {
  const p = state.player;
  const night = state.clock >= 0.58 || state.clock < 0.02;
  for (const f of state.foes) {
    if (f.hitT > 0) f.hitT -= dt;
    if (f.biteT > 0) f.biteT -= dt;
    const d = dist(f.x, f.y, p.x, p.y);
    if (f.kind === 'crab') {
      if (d < CRAB.aggro) {
        moveToward(f, p.x, p.y, CRAB.chaseSpeed, dt);
        f.face = Math.atan2(p.y - f.y, p.x - f.x);
        bitePlayer(state, f, CRAB.damage, CRAB.touch, d);
      } else {
        wander(state, f, CRAB.speed, dt, 0.55, 0.95);
      }
    } else {
      // stalker
      let inLight = false;
      for (const b of state.buildings) {
        if (b.kind === 'campfire' && dist(f.x, f.y, b.x, b.y) < STALKER.lightShy) inLight = true;
      }
      if (state.gear.torch && d < STALKER.lightShy) inLight = true;
      if (!night) {
        wander(state, f, 30, dt, 0.2, 0.7);
      } else if (inLight) {
        // Back away from the light, circling at its edge.
        const away = Math.atan2(f.y - p.y, f.x - p.x);
        f.x += Math.cos(away) * 44 * dt;
        f.y += Math.sin(away) * 44 * dt;
        f.face = Math.atan2(p.y - f.y, p.x - f.x);
      } else if (d < STALKER.aggro) {
        moveToward(f, p.x, p.y, STALKER.speed, dt);
        f.face = Math.atan2(p.y - f.y, p.x - f.x);
        bitePlayer(state, f, STALKER.damage, STALKER.touch, d);
      } else {
        wander(state, f, 60, dt, 0.1, 0.75);
      }
    }
    // Keep creatures on the island and out of the deep.
    const sf = shoreFactor(f.x, f.y);
    if (sf > 0.98) {
      f.x = ISLAND_CX + (f.x - ISLAND_CX) * (0.98 / sf);
      f.y = ISLAND_CY + (f.y - ISLAND_CY) * (0.98 / sf);
    }
  }
}

function moveToward(f, x, y, speed, dt) {
  const d = dist(f.x, f.y, x, y);
  if (d < 2) return;
  f.x += ((x - f.x) / d) * speed * dt;
  f.y += ((y - f.y) / d) * speed * dt;
}

function wander(state, f, speed, dt, lo, hi) {
  f.wanderT -= dt;
  if (f.wanderT <= 0) {
    f.wanderT = 1 + state.rng() * 2;
    const a = f.face + (state.rng() - 0.5) * 2.4;
    const reach = 90;
    f.tx = f.x + Math.cos(a) * reach;
    f.ty = f.y + Math.sin(a) * reach;
    const sf = shoreFactor(f.tx, f.ty);
    if (sf < lo || sf > hi) { f.tx = f.x; f.ty = f.y; }
    f.face = a;
  }
  moveToward(f, f.tx, f.ty, speed * 0.5, dt);
}

function bitePlayer(state, f, damage, touch, d) {
  if (d >= touch + PLAYER_RADIUS || f.biteT > 0) return;
  f.biteT = 0.9;
  const p = state.player;
  p.hp -= damage;
  p.hurtT = 0.3;
  state.events.push('bitten');
}
