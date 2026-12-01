// Ember Isle tuning: every number and colour in one place.
// The island is a fixed 1280 by 720 logical field. The renderer scales it
// to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

// The simulation's fixed step, in seconds: 60 updates a second.
export const STEP = 1 / 60;

// One full day lasts this many seconds of play.
export const DAY_LENGTH = 90;

// Night begins at this fraction of the day (0 is dawn, 1 is next dawn).
export const NIGHT_START = 0.72;
export const NIGHT_END = 0.98;

export const PLAYER = {
  radius: 16,
  speed: 175,
  maxHealth: 100,
  maxHunger: 100,
};

// Hunger falls from full to empty in this many seconds.
export const HUNGER_SECONDS = 170;
export const HUNGER_PER_BERRY = 30;
export const STARVE_DAMAGE_PER_SECOND = 2.5;
export const REST_HEAL_PER_SECOND = 1.6;

export const GATHER_RANGE = 84;
export const CLICK_GATHER_RANGE = 110;
export const FIRE_LIGHT_RADIUS = 205;
export const WOLF_KEEPOUT = 185;

export const COSTS = {
  campfire: { wood: 2, stone: 1 },
  shelter: { wood: 4, stone: 2 },
  wall: { wood: 2, stone: 0 },
};

export const LIMITS = { campfire: 3, shelter: 2, wall: 8 };

export const WOLF = {
  radius: 15,
  speed: 78,
  damage: 8,
  attackCooldown: 1.0,
  spawnInterval: 6,
};

export const PALETTE = {
  grass: '#5d8a46',
  grassDark: '#4e7a3a',
  grassLight: '#6b9a52',
  dirt: '#8a6b48',
  sand: '#c9b078',
  water: '#3f7ea6',
  waterDeep: '#2f6488',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#3f8a35',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  bushLeaf: '#3a7a33',
  berry: '#d43d4f',
  playerShirt: '#e8a33d',
  playerSkin: '#e8c39a',
  playerPants: '#4a5a7a',
  wolf: '#3a3a44',
  wolfDark: '#26262e',
  wolfEye: '#ff5a4a',
  fireCore: '#ffd23d',
  fireMid: '#ff8a2a',
  fireEdge: '#e84a1f',
  wallWood: '#8a6a42',
  shelterCloth: '#c98a4a',
  shelterPole: '#6b4a2b',
  panel: 'rgba(16, 20, 14, 0.72)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f2f0e4',
  muted: '#c9c4ae',
  health: '#58c96b',
  hunger: '#f2a93d',
  barBack: 'rgba(0, 0, 0, 0.55)',
  night: 'rgba(8, 12, 40, 0.55)',
  star: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'ember-isle.best-days';
