// Deterministic screenshot staging: ?shot=<name> puts the game into a
// readable, fully-composed scene and freezes the simulation so the frame
// headless Chrome captures is exactly the staged one.
import { CFG } from './config.js';
import { Crawler } from './entities.js';

export function stageShot(game, name) {
  game.startGame();
  const w = game.world;
  const p = game.player;

  const putTorch = (x) => w.addStructure('torch', x, CFG.floorY);
  const putFire = (x) => w.addStructure('cookfire', x, CFG.floorY);

  if (name === 'day') {
    // Cover: bright midday beam, miner chipping an ore vein by torchlight.
    w.time = 0.25 * CFG.dayLength;
    p.x = 300; p.y = CFG.floorY - CFG.playerH;
    p.inv = { ore: 4, wood: 6, stone: 3, mushroom: 3, meal: 1, crystal: 1 };
    putTorch(380);
    const ore = w.nodes.find((n) => n.kind === 'ore' && Math.abs(n.x - 240) < 120);
    if (ore) ore.hp = 1;
    p.swing = 0.18; // pickaxe mid-swing
  } else if (name === 'build') {
    // Building the lift: two segments up, cookfire lit, platform placed.
    w.time = 0.3 * CFG.dayLength;
    w.liftBuilt = 2;
    p.x = 980; p.y = CFG.floorY - CFG.playerH;
    p.inv = { ore: 6, wood: 8, stone: 4, mushroom: 2, meal: 2, crystal: 2 };
    p.lampUpgraded = true;
    putFire(900);
    putTorch(820);
    w.addStructure('platform', 700, CFG.floorY - 150);
    w.addStructure('platform', 560, CFG.floorY - 240);
  } else if (name === 'night') {
    // Deep night: three crawlers circling the torch ring, crystals glowing.
    w.time = 0.8 * CFG.dayLength;
    p.x = 620; p.y = CFG.floorY - CFG.playerH;
    p.inv = { ore: 8, wood: 4, stone: 2, mushroom: 1, meal: 1, crystal: 0 };
    p.health = 64;
    putTorch(420);
    putTorch(820);
    putFire(620);
    game.crawlers.push(new Crawler(180, CFG.floorY, 2));
    game.crawlers.push(new Crawler(520, CFG.floorY, 2));
    game.crawlers.push(new Crawler(980, CFG.floorY, 2));
  } else if (name === 'escape') {
    // Dawn escape: lift complete, miner riding up the bright shaft.
    w.time = 0.97 * CFG.dayLength;
    w.liftBuilt = 3;
    w.liftRiding = 0.55;
    game.state = 'riding';
    const top = w.liftRideY();
    p.x = (CFG.shaft.x0 + CFG.shaft.x1) / 2 - CFG.playerW / 2;
    p.y = top - CFG.playerH;
    p.inv = { ore: 0, wood: 2, stone: 0, mushroom: 0, meal: 1, crystal: 2 };
    p.lampUpgraded = true;
    putTorch(900);
    putTorch(700);
    putFire(760);
  } else {
    // Unknown shot name: plain midday scene.
    w.time = 0.25 * CFG.dayLength;
  }

  game.frozen = true;
  game.state = 'playing';
  game.toasts = []; // staged frames speak through the HUD, not the intro toast
  game.render();
}
