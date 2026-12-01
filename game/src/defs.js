// defs.js — every tuning number, colour and recipe for Tideborn Isle in one
// place, so the balance can be read (and changed) without hunting through
// the simulation. The view and the simulation both read from here.

// ---- the world -------------------------------------------------------------
export const WORLD_W = 2400;
export const WORLD_H = 1600;
export const ISLAND_CX = 1200;
export const ISLAND_CY = 800;
export const ISLAND_RX = 960; // sand starts where the shore factor passes 0.78
export const ISLAND_RY = 630;

// ---- the day ---------------------------------------------------------------
// One full cycle in seconds. The fraction of the cycle is the clock:
//   0.00 dawn · 0.05–0.48 day · 0.48–0.58 dusk · 0.58–1.00 night
export const CYCLE_SECONDS = 170;
export const START_FRACTION = 0.07; // the castaway wakes just after dawn
export const WIN_DAY = 3;           // raise a shelter and live to this dawn

// ---- the castaway ----------------------------------------------------------
export const PLAYER_SPEED = 178;
export const PLAYER_RADIUS = 14;
export const MAX_HP = 100;
export const MAX_HUNGER = 100;
export const HUNGER_DRAIN = 100 / 250; // a full belly empties in ~250 s
export const STARVE_HP_DRAIN = 2.6;    // hp per second at zero hunger
export const FIRE_HEAL = 4;            // hp per second resting by a campfire
export const FIRE_REST_RADIUS = 74;
export const REACH = 58;               // how far the hands gather
export const ATTACK_RANGE = 66;
export const ATTACK_COOLDOWN = 0.34;
export const FIST_DAMAGE = 12;
export const SPEAR_DAMAGE = 26;

// ---- food ------------------------------------------------------------------
export const BERRY_FOOD = 26;
export const FISH_FOOD = 48;

// ---- gathering ---------------------------------------------------------------
// charges: how many gathers a node gives before it is spent (bushes regrow)
// channel: seconds of holding E per gather
export const NODE_DEFS = {
  palm:    { item: 'wood',  amount: 2, charges: 3, channel: 0.85, sound: 'chop' },
  boulder: { item: 'stone', amount: 1, charges: 4, channel: 1.05, sound: 'chip' },
  bush:    { item: 'berry', amount: 2, charges: 2, channel: 0.55, sound: 'pick', regrow: 40 },
  tuft:    { item: 'fibre', amount: 2, charges: 2, channel: 0.5,  sound: 'pick' },
  ripple:  { item: 'fish',  amount: 1, charges: 99, channel: 1.5, sound: 'splash', cooldown: 8 },
};

// ---- crafting ----------------------------------------------------------------
// key: the number key on the craft bar. placed: buildings go into build mode
// and are set down with a click; gear is carried as soon as it is made.
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', key: '1', placed: true,  cost: { wood: 5, stone: 3 } },
  { id: 'shelter',  name: 'Shelter',  key: '2', placed: true,  cost: { wood: 12, fibre: 6 } },
  { id: 'spear',    name: 'Spear',    key: '3', placed: false, cost: { wood: 4, fibre: 2 } },
  { id: 'torch',    name: 'Torch',    key: '4', placed: false, cost: { wood: 3, fibre: 2 } },
];

// ---- creatures ---------------------------------------------------------------
export const CRAB = { hp: 30, speed: 52, chaseSpeed: 96, damage: 7, aggro: 120, touch: 24 };
export const STALKER = { hp: 46, speed: 118, damage: 10, aggro: 260, touch: 26, lightShy: 120 };
export const STALKERS_PER_NIGHT = 3;

// ---- palette -------------------------------------------------------------------
export const INK = '#17301f';
export const SAND = '#ecd28a';
export const SAND_DARK = '#dcbc66';
export const GRASS = '#69b455';
export const GRASS_DARK = '#4f9a41';
export const SHALLOW = '#3fa7a0';
export const DEEP = '#1d6f8e';
export const DEEPER = '#155a78';
export const WOOD = '#8a5a33';
export const LEAF = '#2e8b47';
export const BERRY = '#d64560';
export const STONE = '#9aa3a8';
export const PAPER = '#fff6dd';
