// view.js — everything Tideborn Isle draws: the island, its creatures, the
// castaway, the HUD and the screens. All art is procedural canvas work in
// one flat style; nothing is loaded from a file.

import {
  WORLD_W, WORLD_H, ISLAND_CX, ISLAND_CY, ISLAND_RX, ISLAND_RY,
  MAX_HP, MAX_HUNGER, RECIPES, NODE_DEFS,
  INK, SAND, SAND_DARK, GRASS, GRASS_DARK, SHALLOW, DEEP, DEEPER,
  WOOD, LEAF, BERRY, STONE, PAPER,
} from './defs.js';
import { shoreFactor, daylight, phaseName, canAfford } from './sim.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

let lightCanvas = null;

// A stable hash so ground speckles stay put between frames.
function hash2(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function cameraFor(player) {
  return {
    x: Math.max(0, Math.min(WORLD_W - VIEW_W, player.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_H - VIEW_H, player.y - VIEW_H / 2)),
  };
}

export function drawScene(ctx, state, ui) {
  const cam = cameraFor(state.player);
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawOcean(ctx, state.time);
  ctx.translate(-cam.x, -cam.y);
  drawIsland(ctx);
  drawRipples(ctx, state);
  for (const n of state.nodes) if (n.kind !== 'ripple') drawNode(ctx, n, state.time);
  for (const b of state.buildings) drawBuilding(ctx, b, state.time);
  for (const f of state.foes) drawFoe(ctx, f, state.time);
  drawPlayer(ctx, state);
  if (ui.buildGhost) drawBuildGhost(ctx, state, ui.buildGhost);
  ctx.restore();
  drawNight(ctx, state, cam);
  drawHud(ctx, state, ui);
  return cam;
}

function drawOcean(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, DEEP);
  g.addColorStop(1, DEEPER);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // Drifting wave strokes out at sea.
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = hash2(i, 7) * WORLD_W;
    const y = hash2(3, i) * WORLD_H;
    if (shoreFactor(x, y) < 1.25) continue;
    const wob = Math.sin(t * 0.9 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(x - 16, y + wob);
    ctx.quadraticCurveTo(x, y - 5 + wob, x + 16, y + wob);
    ctx.stroke();
  }
}

function drawIsland(ctx) {
  // Shallow water shelf.
  ctx.fillStyle = SHALLOW;
  ellipse(ctx, ISLAND_CX, ISLAND_CY, ISLAND_RX * 1.09, ISLAND_RY * 1.09);
  ctx.fill();
  // Sand.
  ctx.fillStyle = SAND;
  ellipse(ctx, ISLAND_CX, ISLAND_CY, ISLAND_RX, ISLAND_RY);
  ctx.fill();
  ctx.fillStyle = SAND_DARK;
  for (let i = 0; i < 60; i++) {
    const a = hash2(i, 21) * Math.PI * 2;
    const f = 0.8 + hash2(21, i) * 0.17;
    ctx.beginPath();
    ctx.arc(ISLAND_CX + Math.cos(a) * ISLAND_RX * f, ISLAND_CY + Math.sin(a) * ISLAND_RY * f, 3 + hash2(i, 9) * 5, 0, 6.29);
    ctx.fill();
  }
  // Grass.
  ctx.fillStyle = GRASS;
  ellipse(ctx, ISLAND_CX, ISLAND_CY, ISLAND_RX * 0.78, ISLAND_RY * 0.78);
  ctx.fill();
  ctx.fillStyle = GRASS_DARK;
  for (let gx = 90; gx < WORLD_W; gx += 90) {
    for (let gy = 90; gy < WORLD_H; gy += 90) {
      const x = gx + hash2(gx, gy) * 50;
      const y = gy + hash2(gy, gx) * 50;
      if (shoreFactor(x, y) > 0.74) continue;
      ctx.fillRect(x, y, 4 + hash2(gx, gy * 3) * 7, 3);
    }
  }
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function drawRipples(ctx, state) {
  for (const n of state.nodes) {
    if (n.kind !== 'ripple' || n.coolT > 0) continue;
    const pulse = (state.time * 0.7 + n.sway) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${0.75 * (1 - pulse)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(n.x, n.y, 8 + pulse * 22, (8 + pulse * 22) * 0.55, 0, 0, 6.29);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(n.x, n.y - 2, 3, 0, 6.29);
    ctx.fill();
  }
}

function drawNode(ctx, n, t) {
  const sway = Math.sin(t * 1.4 + n.sway) * 0.05;
  ctx.save();
  ctx.translate(n.x, n.y);
  if (n.kind === 'palm') {
    ctx.rotate(sway);
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(7, -26, 15, -48);
    ctx.stroke();
    ctx.translate(15, -48);
    ctx.strokeStyle = LEAF;
    ctx.lineWidth = 6;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + sway * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * 20, Math.sin(a) * 12 - 8, Math.cos(a) * 34, Math.sin(a) * 20 + 6);
      ctx.stroke();
    }
    if (n.charges > 0) {
      ctx.fillStyle = '#7a4a21';
      ctx.beginPath(); ctx.arc(-5, 5, 5, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(6, 7, 5, 0, 6.29); ctx.fill();
    }
  } else if (n.kind === 'boulder') {
    ctx.fillStyle = STONE;
    ctx.beginPath();
    ctx.moveTo(-20, 4); ctx.lineTo(-13, -13); ctx.lineTo(3, -19); ctx.lineTo(19, -8); ctx.lineTo(21, 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-13, -13); ctx.lineTo(3, -19); ctx.lineTo(8, -6); ctx.lineTo(-6, -4);
    ctx.closePath(); ctx.fill();
    if (n.charges <= 1) { // nearly spent: crack it
      ctx.strokeStyle = 'rgba(40,40,40,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(1, -4); ctx.lineTo(-3, 3); ctx.stroke();
    }
  } else if (n.kind === 'bush') {
    ctx.fillStyle = LEAF;
    for (const [bx, by, r] of [[-13, -4, 13], [11, -6, 15], [0, -14, 14], [2, 0, 13]]) {
      ctx.beginPath(); ctx.arc(bx, by, r, 0, 6.29); ctx.fill();
    }
    if (n.charges > 0) {
      ctx.fillStyle = BERRY;
      for (const [bx, by] of [[-10, -12], [8, -16], [14, -2], [-2, -4], [-16, -2]]) {
        ctx.beginPath(); ctx.arc(bx, by, 4, 0, 6.29); ctx.fill();
      }
    }
  } else if (n.kind === 'tuft') {
    ctx.strokeStyle = n.charges > 0 ? '#3f9142' : '#7fae6d';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 5, 2);
      ctx.quadraticCurveTo(i * 6, -10, i * 8 + sway * 22, -17 - Math.abs(i) * -2);
      ctx.stroke();
    }
  }
  ctx.restore();
  if (n.charges <= 0 && n.kind !== 'bush') {
    // A spent node reads as a stump / rubble, not a full resource.
    ctx.fillStyle = 'rgba(60,45,25,0.35)';
    ctx.beginPath(); ctx.ellipse(n.x, n.y + 2, 12, 4, 0, 0, 6.29); ctx.fill();
  }
}

function drawBuilding(ctx, b, t) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.kind === 'campfire') {
    ctx.fillStyle = STONE;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 17, Math.sin(a) * 8, 5, 0, 6.29); ctx.fill();
    }
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, 3); ctx.lineTo(11, -3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, -3); ctx.lineTo(11, 3); ctx.stroke();
    const flick = Math.sin(t * 11) * 2.4 + Math.sin(t * 23) * 1.4;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(-9, 0); ctx.quadraticCurveTo(0, -26 - flick, 9, 0); ctx.quadraticCurveTo(0, 6, -9, 0);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(-5, 0); ctx.quadraticCurveTo(0, -15 - flick, 5, 0); ctx.quadraticCurveTo(0, 4, -5, 0);
    ctx.fill();
  } else if (b.kind === 'shelter') {
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, 6); ctx.lineTo(0, -34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, 6); ctx.lineTo(0, -34); ctx.stroke();
    ctx.fillStyle = LEAF;
    ctx.beginPath();
    ctx.moveTo(-38, 2); ctx.lineTo(0, -40); ctx.lineTo(38, 2); ctx.lineTo(24, 2); ctx.lineTo(0, -26); ctx.lineTo(-24, 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.moveTo(-14, 4); ctx.lineTo(0, -16); ctx.lineTo(14, 4);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawFoe(ctx, f, t) {
  ctx.save();
  ctx.translate(f.x, f.y);
  const flash = f.hitT > 0;
  if (f.kind === 'crab') {
    const scuttle = Math.sin(t * 10 + f.seedPhase) * 2;
    ctx.strokeStyle = flash ? '#fff' : '#c1442e';
    ctx.lineWidth = 3;
    for (let s = -1; s <= 1; s += 2) {
      for (let l = 0; l < 3; l++) {
        ctx.beginPath();
        ctx.moveTo(s * 10, -2 + l * 4);
        ctx.lineTo(s * (18 + (l % 2) * 3), 2 + l * 4 + scuttle * (l % 2 ? 1 : -1));
        ctx.stroke();
      }
    }
    ctx.fillStyle = flash ? '#ffd9d0' : '#e0522e';
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 11, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(-15, -9, 7, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(15, -9, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-4, -6, 2.2, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -6, 2.2, 0, 6.29); ctx.fill();
  } else {
    // Stalker: a tall dark shape that is mostly eyes.
    const bob = Math.sin(t * 3.2 + f.seedPhase) * 3;
    ctx.fillStyle = flash ? '#5a5470' : '#23202e';
    ctx.beginPath();
    ctx.moveTo(-11, 10);
    ctx.quadraticCurveTo(-14, -18 + bob, 0, -24 + bob);
    ctx.quadraticCurveTo(14, -18 + bob, 11, 10);
    ctx.quadraticCurveTo(0, 4, -11, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    const look = Math.cos(f.face) * 2.4;
    ctx.beginPath(); ctx.arc(-4.5 + look, -12 + bob, 2.6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(4.5 + look, -12 + bob, 2.6, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(20,40,20,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 12, 13, 5, 0, 0, 6.29); ctx.fill();
  const bob = Math.sin(state.time * 9) * (state.gatherNode ? 0 : 1.2);
  ctx.translate(0, bob * 0.4);
  // Legs + body (a torn teal shirt) + head, facing p.face.
  ctx.fillStyle = '#7a4a21';
  ctx.fillRect(-8, 2, 6, 10);
  ctx.fillRect(3, 2, 6, 10);
  ctx.fillStyle = state.gear.spear ? '#2e7f86' : '#37a0a8';
  ctx.beginPath();
  ctx.ellipse(0, -4, 11, 12, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#f2c188';
  ctx.beginPath(); ctx.arc(0, -19, 8.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#4a2f18';
  ctx.beginPath(); ctx.arc(0, -22.5, 8.5, Math.PI, Math.PI * 2); ctx.fill();
  // Facing tick + held gear.
  const fx = Math.cos(p.face);
  const fy = Math.sin(p.face);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(fx * 4, -19 + fy * 3, 1.8, 0, 6.29); ctx.fill();
  if (state.gear.torch) {
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(9, -6); ctx.lineTo(15, -14); ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath(); ctx.arc(16, -17, 5 + Math.sin(state.time * 12) * 1.2, 0, 6.29); ctx.fill();
  }
  if (state.gear.spear) {
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 3.5;
    ctx.save();
    ctx.rotate(p.face + (p.swingT > 0 ? -0.9 + (0.18 - p.swingT) * 6 : 0.35));
    ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(30, 0); ctx.stroke();
    ctx.fillStyle = STONE;
    ctx.beginPath(); ctx.moveTo(30, -3.5); ctx.lineTo(38, 0); ctx.lineTo(30, 3.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (p.swingT > 0) {
    ctx.strokeStyle = '#f2c188';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -4, 20, p.face - 0.7, p.face + 0.5);
    ctx.stroke();
  }
  if (p.hurtT > 0) {
    ctx.fillStyle = `rgba(214,69,96,${p.hurtT * 1.4})`;
    ctx.beginPath(); ctx.arc(0, -8, 19, 0, 6.29); ctx.fill();
  }
  ctx.restore();

  // Gathering progress ring.
  if (state.gatherNode) {
    const def = NODE_DEFS[state.gatherNode.kind];
    const frac = Math.min(1, state.gatherT / def.channel);
    ctx.strokeStyle = 'rgba(255,246,221,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 34, 11, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBuildGhost(ctx, state, ghost) {
  const ok = ghost.valid;
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.translate(ghost.x, ghost.y);
  ctx.fillStyle = ok ? 'rgba(120,255,150,0.35)' : 'rgba(255,90,90,0.35)';
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, 6.29); ctx.fill();
  ctx.strokeStyle = ok ? '#7dff9e' : '#ff5a5a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  drawBuilding(ctx, { kind: ghost.kind, x: ghost.x, y: ghost.y }, state.time);
}

function drawNight(ctx, state, cam) {
  const dark = 1 - daylight(state.clock);
  if (dark <= 0.03) return;
  if (!lightCanvas) lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW_W;
  lightCanvas.height = VIEW_H;
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW_W, VIEW_H);
  lc.fillStyle = `rgba(10,14,46,${0.72 * dark})`;
  lc.fillRect(0, 0, VIEW_W, VIEW_H);
  lc.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength) => {
    const g = lc.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath(); lc.arc(x, y, r, 0, 6.29); lc.fill();
  };
  for (const b of state.buildings) {
    if (b.kind === 'campfire') hole(b.x - cam.x, b.y - cam.y, 130, 0.95 * dark + 0.05);
  }
  const p = state.player;
  hole(p.x - cam.x, p.y - cam.y, state.gear.torch ? 150 : 62, state.gear.torch ? 0.95 : 0.55);
  lc.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
}

// ---- HUD ---------------------------------------------------------------------

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = 'rgba(10,25,18,0.62)';
  roundRect(ctx, x - 3, y - 3, w + 6, 20, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, x, y, w, 14, 5);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(8, w * Math.min(1, frac)), 14, 5);
    ctx.fill();
  }
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 5, y + 11.5);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const ITEM_LABEL = { wood: 'Wood', stone: 'Stone', fibre: 'Fibre', berry: 'Berries', fish: 'Fish' };
const ITEM_COLOR = { wood: '#b07a3f', stone: '#9aa3a8', fibre: '#7fae6d', berry: '#d64560', fish: '#7ec8e3' };

function drawHud(ctx, state, ui) {
  const p = state.player;
  // Day / phase / clock, top-left.
  ctx.fillStyle = 'rgba(10,25,18,0.62)';
  roundRect(ctx, 14, 12, 218, 58, 10);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${state.day}`, 26, 37);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`${phaseName(state.clock)}${state.buildings.some((b) => b.kind === 'shelter') ? ' · shelter up' : ' · no shelter'}`, 96, 37);
  // Clock track: a sun that rides the bar.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, 26, 48, 194, 8, 4);
  ctx.fill();
  ctx.fillStyle = state.clock > 0.58 || state.clock < 0.02 ? '#8fa3ff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(26 + 194 * state.clock, 52, 6.5, 0, 6.29);
  ctx.fill();

  bar(ctx, 16, 82, 190, p.hp / MAX_HP, p.hp < 30 ? '#d64560' : '#58c96b', `Health ${Math.ceil(p.hp)}`);
  bar(ctx, 16, 108, 190, p.hunger / MAX_HUNGER, p.hunger < 30 ? '#e08a2e' : '#f2b23e', `Hunger ${Math.ceil(p.hunger)}`);

  // Score, top-right.
  ctx.fillStyle = 'rgba(10,25,18,0.62)';
  roundRect(ctx, VIEW_W - 168, 12, 154, 40, 10);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Score ${state.score}`, VIEW_W - 26, 38);

  // Inventory + craft bar along the bottom.
  const items = Object.keys(ITEM_LABEL);
  ctx.fillStyle = 'rgba(10,25,18,0.62)';
  roundRect(ctx, 14, VIEW_H - 58, items.length * 86 + 12, 46, 10);
  ctx.fill();
  items.forEach((item, i) => {
    const x = 26 + i * 86;
    ctx.fillStyle = ITEM_COLOR[item];
    ctx.beginPath(); ctx.arc(x + 8, VIEW_H - 35, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = PAPER;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${ITEM_LABEL[item]} ${state.inv[item]}`, x + 20, VIEW_H - 30);
  });

  const craftX = VIEW_W - (RECIPES.length * 138) - 14;
  ctx.fillStyle = 'rgba(10,25,18,0.62)';
  roundRect(ctx, craftX - 6, VIEW_H - 58, RECIPES.length * 138 + 12, 46, 10);
  ctx.fill();
  RECIPES.forEach((r, i) => {
    const x = craftX + i * 138;
    const afford = canAfford(state, r);
    const owned = !r.placed && state.gear[r.id];
    const selected = state.buildMode === r.id;
    ctx.fillStyle = selected ? 'rgba(255,210,62,0.5)' : owned ? 'rgba(120,200,130,0.28)' : afford ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x, VIEW_H - 52, 128, 34, 8);
    ctx.fill();
    ctx.fillStyle = PAPER;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${r.key} ${r.name}${owned ? ' ✓' : ''}`, x + 8, VIEW_H - 38);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = afford || owned ? PAPER : '#c9a0a0';
    ctx.fillText(Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' · '), x + 8, VIEW_H - 24);
  });

  if (ui.hint) {
    ctx.fillStyle = 'rgba(10,25,18,0.66)';
    const w = ctx.measureText(ui.hint).width + 30;
    roundRect(ctx, (VIEW_W - w) / 2, VIEW_H - 104, w + 60, 30, 9);
    ctx.fill();
    ctx.fillStyle = PAPER;
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ui.hint, VIEW_W / 2, VIEW_H - 84);
  }

  if (state.banner.t > 0) {
    ctx.globalAlpha = Math.min(1, state.banner.t);
    ctx.fillStyle = PAPER;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 8;
    ctx.fillText(state.banner.text, VIEW_W / 2, 74);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

// ---- screens -------------------------------------------------------------------

function veil(ctx, alpha) {
  ctx.fillStyle = `rgba(8,20,26,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawTitle(ctx, state) {
  drawScene(ctx, state, {});
  veil(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('TIDEBORN ISLE', VIEW_W / 2, 218);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('— Survive the Shore —', VIEW_W / 2, 258);
  ctx.fillStyle = PAPER;
  ctx.font = '19px system-ui, sans-serif';
  const lines = [
    'Washed ashore at dawn. The island provides — if you work for it.',
    'Gather wood, stone, fibre, berries and fish. Raise a campfire and a shelter.',
    'Crabs snap by day. After dark, the stalkers hunt — and only firelight holds them off.',
    'Build the shelter and live to see the dawn of Day 3.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 322 + i * 30));
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,246,221,0.85)';
  ctx.fillText('WASD move · hold E to gather · click to attack · 1–4 craft · 5/6 eat · P pause', VIEW_W / 2, 478);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('Click or press Space to start', VIEW_W / 2, 548);
}

export function drawEnd(ctx, state) {
  drawScene(ctx, state, {});
  veil(ctx, 0.58);
  const won = state.status === 'won';
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd23e' : '#ff8d9d';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(won ? 'YOU SURVIVED' : 'THE ISLE CLAIMS YOU', VIEW_W / 2, 220);
  ctx.fillStyle = PAPER;
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText(
    won ? 'Dawn of Day 3 breaks over a roof you built yourself.'
      : `You lasted to Day ${state.day}. The tide takes the rest.`,
    VIEW_W / 2, 264);
  const s = state.endStats ?? state.stats;
  ctx.font = '19px system-ui, sans-serif';
  const rows = [
    `Score ${state.score}`,
    `Gathered ${s.gathered} · Built ${s.built} · Foes beaten ${s.kills} · Meals eaten ${s.eaten}`,
  ];
  rows.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 330 + i * 32));
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('Click or press Space to try again', VIEW_W / 2, 448);
}

export function drawPaused(ctx, state) {
  drawScene(ctx, state, {});
  veil(ctx, 0.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 330);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P or Esc to keep surviving', VIEW_W / 2, 372);
}
