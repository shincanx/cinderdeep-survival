// The cave: floor, ledges, resource nodes, player-built structures and the
// lift shaft. Layout is seeded so a seed always grows the same cave.
import { CFG, NODE_DEFS } from './config.js';
import { mulberry32, range, intRange } from './random.js';

export class World {
  constructor(seed) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.time = 0.22 * CFG.dayLength; // start mid-morning
    this.day = 1;
    this.nodes = [];
    this.structures = []; // {kind:'torch'|'platform'|'cookfire', x, y, ...}
    this.liftBuilt = 0;
    this.liftRiding = 0; // 0..1 progress while riding up
    this.stalactites = [];
    this.stalagmites = [];
    this.motes = []; // dust motes drifting in the light shaft
    this.buildWorld();
  }

  buildWorld() {
    // Decorative rock teeth, seeded.
    for (let i = 0; i < 26; i++) {
      this.stalactites.push({ x: range(this.rng, 20, 1260), len: range(this.rng, 24, 90), w: range(this.rng, 14, 34) });
    }
    for (let i = 0; i < 18; i++) {
      this.stalagmites.push({ x: range(this.rng, 20, 1260), h: range(this.rng, 16, 60), w: range(this.rng, 18, 40) });
    }
    for (let i = 0; i < 40; i++) {
      this.motes.push({
        x: range(this.rng, CFG.shaft.x0 + 6, CFG.shaft.x1 - 6),
        y: range(this.rng, 0, CFG.floorY),
        s: range(this.rng, 1, 3), v: range(this.rng, 4, 14), drift: range(this.rng, -6, 6),
      });
    }
    // Resource nodes from the spawn table.
    for (const [kind, x, support] of CFG.nodeSpawns) {
      const def = NODE_DEFS[kind];
      let y;
      if (support === 'floor') y = CFG.floorY;
      else y = CFG.ledges[support].y;
      this.nodes.push({
        kind, x: x + range(this.rng, -8, 8), y, hp: def.hits, maxHp: def.hits,
        alive: true, regrowAt: 0, wobble: this.rng() * Math.PI * 2,
      });
    }
  }

  // --- day / night -------------------------------------------------------
  // t in [0,1): 0.00-0.55 day, 0.55-0.65 dusk, 0.65-0.95 night, 0.95-1.00 dawn.
  timeOfDay() { return (this.time / CFG.dayLength) % 1; }

  daylight() {
    const t = this.timeOfDay();
    if (t < 0.5) return 1;
    if (t < 0.65) return 1 - (t - 0.5) / 0.15 * 0.92;
    if (t < 0.9) return 0.08;
    if (t < 0.97) return 0.08 + (t - 0.9) / 0.07 * 0.6;
    return 0.68 + (t - 0.97) / 0.03 * 0.32;
  }

  isNight() { const t = this.timeOfDay(); return t >= 0.65 && t < 0.95; }
  isDusk() { const t = this.timeOfDay(); return t >= 0.5 && t < 0.65; }
  phaseName() {
    const t = this.timeOfDay();
    if (t < 0.5) return 'Day';
    if (t < 0.65) return 'Dusk';
    if (t < 0.9) return 'Night';
    return 'Dawn';
  }

  advance(dt) {
    const before = this.timeOfDay();
    this.time += dt;
    const after = this.timeOfDay();
    // Dawn crossed: new day, mushrooms regrow.
    if (before > after || (before < 0.97 && after >= 0.97)) {
      this.day += 1;
      for (const n of this.nodes) {
        if (n.kind === 'mushroom' && !n.alive) { n.alive = true; n.hp = NODE_DEFS.mushroom.hits; }
      }
      return 'dawn';
    }
    return null;
  }

  // --- structures ---------------------------------------------------------
  addStructure(kind, x, y) {
    const s = { kind, x, y, born: this.time, flick: Math.random() * 10 };
    if (kind === 'platform') { s.w = 120; s.h = 16; }
    this.structures.push(s);
    return s;
  }

  torches() { return this.structures.filter((s) => s.kind === 'torch'); }
  cookfires() { return this.structures.filter((s) => s.kind === 'cookfire'); }
  platforms() {
    // Built platforms plus the cave's own ledges, as one-way platforms.
    const list = CFG.ledges.map((l) => ({ x: l.x, y: l.y, w: l.w, h: 14 }));
    for (const s of this.structures) {
      if (s.kind === 'platform') list.push({ x: s.x - 60, y: s.y, w: 120, h: 16 });
    }
    return list;
  }

  // Light sources for the darkness pass: {x, y, r}.
  lightSources(player) {
    const out = [];
    const lampR = player.lampUpgraded ? CFG.lampRadiusUpgraded : CFG.lampRadius;
    out.push({ x: player.x, y: player.y - 14, r: lampR });
    for (const t of this.torches()) out.push({ x: t.x, y: t.y - 26, r: CFG.torchRadius });
    for (const c of this.cookfires()) out.push({ x: c.x, y: c.y - 18, r: CFG.cookfireRadius });
    for (const n of this.nodes) {
      if (n.alive && n.kind === 'crystal') out.push({ x: n.x, y: n.y - 14, r: 70 });
    }
    return out;
  }

  // Is a point inside any light radius? Crawlers will not enter lit ground.
  litAt(x, y, player) {
    for (const s of this.lightSources(player)) {
      const dx = x - s.x, dy = y - s.y;
      if (dx * dx + dy * dy < s.r * s.r) return true;
    }
    return false;
  }

  // Lift platform top: rests on the floor when idle, rises toward the
  // surface (y=60) while riding. liftRiding goes 0..1 during the escape.
  liftRideY() {
    return CFG.floorY - this.liftRiding * (CFG.floorY - 60);
  }

  updateMotes(dt) {
    for (const m of this.motes) {
      m.y += m.v * dt;
      m.x += m.drift * dt * 0.2;
      if (m.y > CFG.floorY) { m.y = -4; m.x = range(this.rng, CFG.shaft.x0 + 6, CFG.shaft.x1 - 6); }
    }
  }
}
