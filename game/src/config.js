// Pulau Senja — tuning, palette and crafting recipes.
// One island, one survivor, one night at a time: gather by day, build before
// dark, and keep the fire between you and the wolves.
export const STEP = 1 / 60;

export const VIEW = { width: 1280, height: 800 };

export const WORLD = {
  width: 2400,
  height: 1800,
  islandX: 1200,
  islandY: 900,
  islandRX: 1020,
  islandRY: 720,
  beach: 95,
};

export const DAY_LENGTH = 120; // seconds in one full day-night cycle
export const DAY_FRACTION = 0.62; // share of the cycle that is daylight
export const DUSK_FRACTION = 0.1; // share of the cycle the light fades in/out over

export const PLAYER = {
  speed: 205,
  radius: 16,
  gatherRange: 56,
  gatherCooldown: 0.35,
  maxHealth: 100,
  maxHunger: 100,
};

export const HUNGER_DRAIN = 100 / 260; // hunger points lost per second
export const STARVE_DAMAGE = 2; // health lost per second while hunger is empty
export const BERRY_FOOD = 30; // hunger restored by eating one berry

export const WOLF = {
  hp: 60,
  speed: 118,
  radius: 18,
  damage: 10,
  attackRange: 42,
  attackCooldown: 1.2,
  maxAlive: 3,
  spawnInterval: 9,
};

export const SPEAR = { damage: 30, range: 108, cooldown: 0.5 };
export const FIST = { damage: 12, range: 60, cooldown: 0.45 };

export const CAMPFIRE = { lightRadius: 280, safeRadius: 178, warmRadius: 120, warmRate: 1 };
export const TORCH = { lightRadius: 155, scareRadius: 150 };
export const SHELTER = { healRate: 2.5, safeRadius: 130, lightRadius: 110 };

// Crafting recipes, in the order the crafting panel shows them.
export const RECIPES = [
  { key: '1', id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light + a safe zone' },
  { key: '2', id: 'spear', name: 'Spear', cost: { wood: 3, stone: 2 }, desc: 'Fight the wolves' },
  { key: '3', id: 'torch', name: 'Torch', cost: { wood: 2, berry: 1 }, desc: 'Light + scares wolves' },
  { key: '4', id: 'shelter', name: 'Shelter', cost: { wood: 8, stone: 4 }, desc: 'Heal through the night' },
];

export const YIELD = { tree: { wood: 2 }, rock: { stone: 2 }, bush: { berry: 3 } };
export const NODE_HITS = 3; // gathers before a node is spent
export const NODE_REGROW = 40; // seconds before a spent node grows back

export const COLORS = {
  seaDeep: '#0e4a5e',
  seaShallow: '#1d7a8c',
  sand: '#e8d29a',
  sandWet: '#d9bf7e',
  grass: '#5d9b4a',
  grassDark: '#4c8339',
  grassLight: '#79b45e',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#4a8a3c',
  rock: '#8d8d96',
  rockDark: '#6e6e78',
  berry: '#d63a4e',
  berryLeaf: '#3c7a34',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireEdge: '#e5481f',
  night: '#050a24',
  hudPanel: 'rgba(12, 20, 28, 0.72)',
  hudBorder: 'rgba(255, 236, 180, 0.55)',
  hudText: '#fff3d6',
  hudMuted: '#c9d6c2',
  health: '#e5484d',
  hunger: '#f5a623',
  danger: '#ff4d4d',
};
