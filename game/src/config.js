// CINDERDEEP — configuration. Every number that tunes the game lives here,
// so the balance (costs, cycle length, drain rates) can be read at a glance.
export const CFG = {
  viewW: 1280,
  viewH: 720,
  floorY: 620, // top of the cave floor
  gravity: 0.55,
  moveSpeed: 3.6,
  jumpVel: -12.6,
  playerW: 34,
  playerH: 52,
  pickRange: 84, // how far the pickaxe reaches
  dayLength: 75, // seconds per full day/night cycle
  hungerMax: 100,
  hungerDrain: 0.55, // hunger lost per second
  healthMax: 100,
  crawlerDamage: 8,
  starveDamage: 2, // health lost per second while hunger is 0
  regenRate: 1.5, // health per second while well fed and unhurt
  lampRadius: 115, // helmet lamp light radius
  lampRadiusUpgraded: 175, // after 2 light crystals
  torchRadius: 150,
  cookfireRadius: 130,
  liftSegments: 3,
  shaft: { x0: 1040, x1: 1160 }, // the light shaft / lift well on the right
  costs: {
    torch: { wood: 2 },
    platform: { wood: 3 },
    cookfire: { stone: 4, wood: 2 },
    lift: { ore: 3, wood: 3 },
  },
  food: { mushroom: 22, meal: 55 },
  // One-way ledges the miner can jump up through and land on.
  ledges: [
    { x: 60, y: 500, w: 240 },
    { x: 380, y: 430, w: 260 },
    { x: 700, y: 500, w: 220 },
    { x: 900, y: 420, w: 120 },
    { x: 170, y: 350, w: 150 },
  ],
  // Where resource nodes sit: [kind, x, support] — support is 'floor' or a ledge index.
  nodeSpawns: [
    ['ore', 180, 'floor'], ['ore', 560, 'floor'], ['ore', 900, 'floor'],
    ['ore', 470, 1], ['ore', 820, 2],
    ['crystal', 330, 0], ['crystal', 760, 2], ['crystal', 1100, 'floor'],
    ['mushroom', 120, 'floor'], ['mushroom', 420, 'floor'], ['mushroom', 700, 'floor'],
    ['mushroom', 980, 'floor'], ['mushroom', 600, 1],
    ['timber', 280, 'floor'], ['timber', 640, 'floor'], ['timber', 1020, 'floor'],
    ['timber', 240, 0],
    ['stone', 360, 'floor'], ['stone', 780, 'floor'], ['stone', 520, 1], ['stone', 950, 2],
  ],
};

// Node definitions: hits to deplete, yield per hit, what it gives, regrow time.
export const NODE_DEFS = {
  ore: { hits: 3, yield: 2, gives: 'ore', label: 'Iron ore', color: '#c98a4b', regrow: 0 },
  crystal: { hits: 2, yield: 1, gives: 'crystal', label: 'Light crystal', color: '#7fe7ff', regrow: 0 },
  mushroom: { hits: 1, yield: 2, gives: 'mushroom', label: 'Glowcap mushroom', color: '#e8e36a', regrow: 'dawn' },
  timber: { hits: 2, yield: 3, gives: 'wood', label: 'Old timber', color: '#a4713d', regrow: 0 },
  stone: { hits: 2, yield: 2, gives: 'stone', label: 'Loose stone', color: '#9aa3ad', regrow: 0 },
};

export const BUILD_DEFS = {
  torch: { name: 'Torch', key: '1', cost: CFG.costs.torch, desc: 'Light that crawlers fear' },
  platform: { name: 'Platform', key: '2', cost: CFG.costs.platform, desc: 'Wooden ledge to climb on' },
  cookfire: { name: 'Cookfire', key: '3', cost: CFG.costs.cookfire, desc: 'Cook mushrooms into meals' },
  lift: { name: 'Lift segment', key: '4', cost: CFG.costs.lift, desc: 'Build 3 to escape the deep' },
};
