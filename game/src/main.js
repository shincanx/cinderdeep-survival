// CINDERDEEP — game loop and rules: hunger, mining, building, combat,
// the day/night cycle, the lift escape, and win/lose.
import { CFG, BUILD_DEFS, NODE_DEFS } from './config.js';
import { World } from './world.js';
import { Player, Crawler } from './entities.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';

export class Game {
  constructor(canvas, seed) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.input = new Input(canvas);
    this.sound = new SoundBank();
    this.seed = seed;
    this.now = 0;
    this.state = 'title'; // title | playing | paused | riding | win | over
    this.frozen = false; // screenshot mode: render, don't simulate
    this.toasts = [];
    this.spawnTimer = 0;
    this.stats = { ore: 0, nodes: 0, crawlers: 0, meals: 0 };
    this.startGame();
    this.state = 'title';
    window.__game = this;
  }

  startGame() {
    this.world = new World(this.seed);
    this.player = new Player();
    this.crawlers = [];
    this.toasts = [];
    this.spawnTimer = 3;
    this.stats = { ore: 0, nodes: 0, crawlers: 0, meals: 0 };
    this.state = 'playing';
    this.addToast('Day 1 — mine ore, gather food, build before night falls', '#ffe9a8');
  }

  toast(text, color) {
    this.toasts.push({ text, color: color || '#ffe9a8', until: this.now + 4 });
  }
  addToast(text, color) { this.toast(text, color); }

  // --- actions ---------------------------------------------------------------
  tryBuild(kind) {
    const p = this.player;
    const def = BUILD_DEFS[kind];
    if (!def) return;
    for (const [res, n] of Object.entries(def.cost)) {
      if (p.inv[res] < n) {
        this.toast(`Need ${n} ${res} for ${def.name} (have ${p.inv[res]})`, '#ff9a8a');
        this.sound.denied();
        return;
      }
    }
    if (kind === 'torch' && this.world.torches().length >= 10) {
      this.toast('No more torches fit in this cave', '#ff9a8a');
      return;
    }
    if (kind === 'lift') {
      if (p.cx < CFG.shaft.x0 || p.cx > CFG.shaft.x1) {
        this.toast('Stand inside the light shaft to build the lift', '#ff9a8a');
        this.sound.denied();
        return;
      }
      if (this.world.liftBuilt >= CFG.liftSegments) {
        this.toast('The lift is already complete — press E to ride up!', '#ffd94d');
        return;
      }
    }
    if (kind === 'cookfire' && !p.onGround) {
      this.toast('Cookfires need solid ground', '#ff9a8a');
      return;
    }
    for (const [res, n] of Object.entries(def.cost)) p.inv[res] -= n;
    if (kind === 'torch') {
      this.world.addStructure('torch', p.cx, p.feetY);
      this.toast('Torch built — crawlers fear its light', '#ffd94d');
    } else if (kind === 'platform') {
      this.world.addStructure('platform', p.cx, p.y - 60);
      this.toast('Platform built — jump up to it', '#ffd94d');
    } else if (kind === 'cookfire') {
      this.world.addStructure('cookfire', p.cx, p.feetY);
      this.toast('Cookfire built — press E beside it to cook', '#ffd94d');
    } else if (kind === 'lift') {
      this.world.liftBuilt += 1;
      if (this.world.liftBuilt >= CFG.liftSegments) {
        this.toast('★ LIFT COMPLETE — stand in the shaft and press E to escape!', '#ffd94d');
        this.sound.win();
      } else {
        this.toast(`Lift segment ${this.world.liftBuilt}/${CFG.liftSegments} built`, '#ffd94d');
      }
    }
    this.sound.build();
  }

  contextAction() {
    const p = this.player;
    // Ride the lift.
    if (this.world.liftBuilt >= CFG.liftSegments && p.cx > CFG.shaft.x0 && p.cx < CFG.shaft.x1) {
      this.state = 'riding';
      this.toast('The lift groans awake…', '#ffd94d');
      this.sound.win();
      return;
    }
    // Cook beside a cookfire.
    const fire = this.world.cookfires().find((c) => Math.abs(c.x - p.cx) < 110 && Math.abs(c.y - p.feetY) < 60);
    if (fire && p.inv.mushroom > 0) {
      p.inv.mushroom -= 1;
      p.inv.meal += 1;
      this.stats.meals += 1;
      this.toast('Cooked a hearty meal (+55 hunger)', '#ff9a5c');
      this.sound.eat();
      return;
    }
    // Eat the best food on hand.
    const ate = p.eat('meal') || p.eat('mushroom');
    if (ate) {
      this.toast(ate === 'meal' ? 'Ate a hearty meal (+55 hunger)' : 'Ate a glowcap mushroom (+22 hunger)', '#d8f5c0');
      this.sound.eat();
    } else {
      this.toast('Nothing to eat — gather glowcap mushrooms', '#ff9a8a');
      this.sound.denied();
    }
  }

  swingPickaxe() {
    const p = this.player;
    if (p.swing > 0) return;
    p.swing = 0.25;
    p.swingDir = this.input.mouse.clickX ? (this.input.mouse.clickX >= p.cx ? 1 : -1) : p.facing;
    // Nearest mineable node in reach.
    let best = null, bestD = CFG.pickRange;
    for (const n of this.world.nodes) {
      if (!n.alive) continue;
      const d = Math.hypot(n.x - p.cx, (n.y - 16) - p.cy);
      if (d < bestD) { best = n; bestD = d; }
    }
    if (best) {
      const def = NODE_DEFS[best.kind];
      best.hp -= 1;
      p.inv[def.gives] += def.yield;
      this.stats.nodes += 1;
      if (def.gives === 'ore') this.stats.ore += def.yield;
      if (def.gives === 'crystal' && p.inv.crystal >= 2 && !p.lampUpgraded) {
        p.lampUpgraded = true;
        this.toast('✦ Lamp brightened! Your helmet lamp now burns far and wide', '#7fe7ff');
      }
      this.sound.mine();
      if (best.hp <= 0) {
        best.alive = false;
        this.toast(`${def.label} depleted`, '#e8dcc0');
      }
      return;
    }
    // Otherwise swing at the nearest crawler in reach.
    let foe = null, foeD = 80;
    for (const c of this.crawlers) {
      const d = Math.hypot(c.cx - p.cx, (c.y - 15) - p.cy);
      if (d < foeD) { foe = c; foeD = d; }
    }
    if (foe) {
      foe.hp -= 1;
      foe.flee = 1.4;
      foe.x += (foe.cx < p.cx ? -1 : 1) * 26;
      this.sound.hitCrawler();
      if (foe.hp <= 0) {
        this.crawlers.splice(this.crawlers.indexOf(foe), 1);
        this.stats.crawlers += 1;
        this.toast('Crawler beaten!', '#d8f5c0');
        this.sound.crawlerDie();
      }
    } else {
      this.sound.mine(); // swing and miss: still a thunk of the pick
    }
  }

  spawnCrawler() {
    const side = Math.random() < 0.5 ? 24 : CFG.viewW - 68;
    this.crawlers.push(new Crawler(side, CFG.floorY, this.world.day));
  }

  // --- frame -------------------------------------------------------------------
  update(dt) {
    this.now += dt;
    this.toasts = this.toasts.filter((t) => t.until > this.now);
    const input = this.input;

    if (this.state === 'title') {
      if (input.mouse.clicked || input.wasPressed('enter') || input.wasPressed(' ')) {
        this.sound.ensure();
        this.startGame();
      }
      input.endFrame();
      return;
    }
    if (this.state === 'win' || this.state === 'over') {
      if (input.wasPressed('r')) this.startGame();
      input.endFrame();
      return;
    }
    if (this.state === 'paused') {
      if (input.wasPressed('p') || input.wasPressed('escape')) this.state = 'playing';
      input.endFrame();
      return;
    }

    // Riding the lift up: the platform carries the player to the surface.
    if (this.state === 'riding') {
      this.world.liftRiding = Math.min(1, this.world.liftRiding + dt / 4.5);
      const top = this.world.liftRideY();
      this.player.y = top - this.player.h;
      this.player.vy = 0;
      if (this.world.liftRiding >= 1) {
        this.state = 'win';
        this.sound.win();
      }
      this.world.updateMotes(dt);
      input.endFrame();
      return;
    }

    // --- playing ---
    const p = this.player;
    const w = this.world;

    if (input.wasPressed('p') || input.wasPressed('escape')) { this.state = 'paused'; input.endFrame(); return; }
    if (input.wasPressed('m')) {
      this.sound.muted = !this.sound.muted;
      this.toast(this.sound.muted ? 'Sound muted' : 'Sound on', '#e8dcc0');
    }
    if (input.wasPressed('1')) this.tryBuild('torch');
    if (input.wasPressed('2')) this.tryBuild('platform');
    if (input.wasPressed('3')) this.tryBuild('cookfire');
    if (input.wasPressed('4')) this.tryBuild('lift');
    if (input.wasPressed('e')) this.contextAction();
    if (input.mouse.clicked || input.wasPressed(' ')) {
      this.sound.ensure();
      this.swingPickaxe();
    }

    p.update(dt, input, w);

    // Hunger drains; starvation hurts; a full belly slowly heals.
    p.hunger -= CFG.hungerDrain * dt;
    if (p.hunger <= 0) {
      p.hunger = 0;
      p.health -= CFG.starveDamage * dt;
    } else if (p.hunger > 50 && this.now - p.hurtAt > 5) {
      p.health = Math.min(CFG.healthMax, p.health + CFG.regenRate * dt);
    }
    if (p.health <= 0) {
      p.health = 0;
      this.state = 'over';
      input.endFrame();
      return;
    }

    // Day/night advance.
    const event = w.advance(dt);
    if (event === 'dawn') {
      this.toast(`Dawn of day ${w.day} — glowcaps regrew`, '#ffd94d');
      this.sound.dawn();
    }
    w.updateMotes(dt);

    // Crawlers: more of them, and bolder, as nights pass.
    this.spawnTimer -= dt;
    if (w.isNight() && this.spawnTimer <= 0) {
      const cap = Math.min(2 + w.day, 5);
      if (this.crawlers.length < cap) {
        this.spawnCrawler();
        this.toast('Something stirs in the dark…', '#ff9a8a');
      }
      this.spawnTimer = 5;
    }
    for (const c of [...this.crawlers]) {
      const hit = c.update(dt, w, p, this.now);
      if (hit === 'bite') this.sound.hurt();
    }
    if (p.health <= 0) { this.state = 'over'; }

    input.endFrame();
  }

  render() {
    this.renderer.draw(this);
  }
}

// --- boot ----------------------------------------------------------------------
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const canvas = document.getElementById('game');
canvas.width = CFG.viewW;
canvas.height = CFG.viewH;
const game = new Game(canvas, seed);

if (params.get('selftest')) {
  runSelfTest(game);
} else if (params.get('shot')) {
  stageShot(game, params.get('shot'));
}

let last = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  if (!game.frozen) game.update(dt);
  game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// --- scripted play-test ----------------------------------------------------------
// Drives the real game object with synthetic input and writes PASS/FAIL lines
// into #testlog (readable via --dump-dom) and document.title. Only runs with
// ?selftest=1; inert in normal play.
function runSelfTest(game) {
  const log = [];
  const ok = (name, cond) => log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  const step = (n) => { for (let i = 0; i < n; i++) game.update(1 / 60); };
  try {
    game.startGame();
    ok('starts in playing state', game.state === 'playing');

    const x0 = game.player.x;
    game.input.injectKey('d');
    step(30);
    game.input.injectKeyUp('d');
    ok('player moves right', game.player.x > x0 + 20);

    game.input.injectKey('w');
    game.update(1 / 60);
    game.input.injectKeyUp('w');
    ok('player jumps', game.player.y < CFG.floorY - CFG.playerH - 4);
    step(120);
    ok('player lands back on ground', game.player.onGround);

    // Mine the first ore vein.
    const ore = game.world.nodes.find((n) => n.kind === 'ore');
    game.player.x = ore.x - 40; game.player.y = CFG.floorY - CFG.playerH; game.player.vy = 0;
    const oreBefore = game.player.inv.ore;
    game.input.injectClick(ore.x, ore.y - 16);
    game.update(1 / 60);
    ok('mining ore yields ore', game.player.inv.ore > oreBefore);
    ok('ore node loses a hit', ore.hp === ore.maxHp - 1);
    step(20); // let the pickaxe swing finish before the next strike

    // Gather mushrooms.
    const mush = game.world.nodes.find((n) => n.kind === 'mushroom');
    game.player.x = mush.x - 40; game.player.y = CFG.floorY - CFG.playerH;
    const mushBefore = game.player.inv.mushroom;
    game.input.injectClick(mush.x, mush.y - 16);
    game.update(1 / 60);
    ok('gathering yields mushrooms', game.player.inv.mushroom >= mushBefore + 2);
    step(20);

    // Build torch / platform / cookfire.
    game.player.inv.wood = 5; game.player.inv.stone = 4;
    game.input.injectKey('1'); game.update(1 / 60); game.input.injectKeyUp('1');
    ok('torch builds and spends wood', game.world.torches().length === 1 && game.player.inv.wood === 3);
    game.input.injectKey('2'); game.update(1 / 60); game.input.injectKeyUp('2');
    ok('platform builds', game.world.structures.some((s) => s.kind === 'platform'));
    game.player.inv.wood = 2; game.player.inv.stone = 4;
    game.input.injectKey('3'); game.update(1 / 60); game.input.injectKeyUp('3');
    ok('cookfire builds', game.world.cookfires().length === 1);

    // Cook a meal, then eat it.
    game.player.inv.mushroom = 1;
    game.player.x = game.world.cookfires()[0].x - 30;
    game.input.injectKey('e'); game.update(1 / 60); game.input.injectKeyUp('e');
    ok('cooking turns mushroom into meal', game.player.inv.meal === 1 && game.player.inv.mushroom === 0);
    game.player.x = 200; game.player.inv.mushroom = 0;
    game.player.hunger = 40;
    game.input.injectKey('e'); game.update(1 / 60); game.input.injectKeyUp('e');
    ok('eating a meal restores hunger', game.player.hunger > 90);

    // Fight a crawler (clear nearby nodes so the swing lands on the crawler).
    game.world.nodes.forEach((n) => { if (Math.abs(n.x - game.player.cx) < 130) n.alive = false; });
    const c = new Crawler(game.player.x + 60, CFG.floorY, 1);
    c.hp = 1;
    game.crawlers.push(c);
    game.input.injectClick(c.cx, c.y - 15);
    game.update(1 / 60);
    ok('pickaxe kills a crawler', game.crawlers.length === 0 && game.stats.crawlers === 1);

    // Night spawns crawlers.
    game.world.time = 0.8 * CFG.dayLength;
    game.spawnTimer = 0.1;
    step(400);
    ok('crawlers spawn at night', game.crawlers.length >= 1);

    // Hunger drains over time.
    const h0 = game.player.hunger;
    step(120);
    ok('hunger drains', game.player.hunger < h0);

    // Build the lift and ride it to victory.
    game.player.inv.ore = 9; game.player.inv.wood = 9;
    game.player.x = (CFG.shaft.x0 + CFG.shaft.x1) / 2 - 17;
    game.player.y = CFG.floorY - CFG.playerH;
    for (let i = 0; i < 3; i++) {
      game.input.injectKey('4'); game.update(1 / 60); game.input.injectKeyUp('4');
    }
    ok('lift completes at 3 segments', game.world.liftBuilt === 3);
    game.input.injectKey('e'); game.update(1 / 60); game.input.injectKeyUp('e');
    ok('pressing E in the shaft starts the ride', game.state === 'riding');
    step(300);
    ok('riding the lift wins the game', game.state === 'win');

    // Losing: starve to death on a fresh game.
    game.startGame();
    game.player.health = 1; game.player.hunger = 0;
    step(120);
    ok('starvation ends the game', game.state === 'over');
  } catch (err) {
    log.push(`FAIL exception: ${err && err.message}`);
  }
  const passed = log.filter((l) => l.startsWith('PASS')).length;
  const total = log.length;
  const text = log.join('\n') + `\nSELFTEST ${passed}/${total}`;
  const pre = document.getElementById('testlog');
  if (pre) pre.textContent = text;
  document.title = `SELFTEST ${passed}/${total}`;
  window.__selftest = text;
}
