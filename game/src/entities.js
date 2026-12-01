// Entities: the miner (player) and the cave crawlers (threat).
import { CFG } from './config.js';

export class Player {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = 120;
    this.y = CFG.floorY - CFG.playerH;
    this.vx = 0;
    this.vy = 0;
    this.w = CFG.playerW;
    this.h = CFG.playerH;
    this.onGround = true;
    this.facing = 1; // 1 right, -1 left
    this.health = CFG.healthMax;
    this.hunger = CFG.hungerMax;
    this.inv = { ore: 0, wood: 0, stone: 0, mushroom: 0, meal: 0, crystal: 0 };
    this.swing = 0; // pickaxe swing timer
    this.swingDir = 1;
    this.hurtAt = -99; // last damage time (for regen delay)
    this.lampUpgraded = false;
    this.walkPhase = 0;
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get feetY() { return this.y + this.h; }

  update(dt, input, world) {
    const left = input.held('a') || input.held('arrowleft');
    const right = input.held('d') || input.held('arrowright');
    const jump = input.wasPressed('w') || input.wasPressed('arrowup') || input.wasPressed(' ');

    this.vx = 0;
    if (left) { this.vx = -CFG.moveSpeed; this.facing = -1; }
    if (right) { this.vx = CFG.moveSpeed; this.facing = 1; }
    if (left && right) this.vx = 0;

    if (jump && this.onGround) {
      this.vy = CFG.jumpVel;
      this.onGround = false;
    }
    this.vy += CFG.gravity;
    if (this.vy > 16) this.vy = 16;

    // Horizontal move + wall clamp.
    this.x += this.vx;
    if (this.x < 8) this.x = 8;
    if (this.x > CFG.viewW - this.w - 8) this.x = CFG.viewW - this.w - 8;

    // Vertical move + one-way platform landing.
    const prevFeet = this.feetY;
    this.y += this.vy;
    this.onGround = false;
    if (this.feetY >= CFG.floorY) {
      this.y = CFG.floorY - this.h;
      this.vy = 0;
      this.onGround = true;
    } else if (this.vy >= 0) {
      for (const p of world.platforms()) {
        if (prevFeet <= p.y + 1 && this.feetY >= p.y && this.cx > p.x - 4 && this.cx < p.x + p.w + 4) {
          this.y = p.y - this.h;
          this.vy = 0;
          this.onGround = true;
          break;
        }
      }
    }
    // Lift platform is solid ground too, once built (it rests on the floor
    // when idle and rises while the player rides it up).
    if (world.liftBuilt > 0 && this.vy >= 0) {
      const top = world.liftRideY();
      const lx0 = CFG.shaft.x0 + 4, lx1 = CFG.shaft.x1 - 4;
      if (prevFeet <= top + 1 && this.feetY >= top && this.cx > lx0 && this.cx < lx1) {
        this.y = top - this.h;
        this.vy = 0;
        this.onGround = true;
      }
    }

    if (this.vx !== 0 && this.onGround) this.walkPhase += dt * 12;
    if (this.swing > 0) this.swing -= dt;
  }

  damage(amount, now) {
    this.health -= amount;
    this.hurtAt = now;
    if (this.health < 0) this.health = 0;
  }

  eat(kind) {
    if (kind === 'meal' && this.inv.meal > 0) {
      this.inv.meal--;
      this.hunger = Math.min(CFG.hungerMax, this.hunger + CFG.food.meal);
      return 'meal';
    }
    if (kind === 'mushroom' && this.inv.mushroom > 0) {
      this.inv.mushroom--;
      this.hunger = Math.min(CFG.hungerMax, this.hunger + CFG.food.mushroom);
      return 'mushroom';
    }
    return null;
  }
}

export class Crawler {
  constructor(x, y, day) {
    this.x = x;
    this.y = y; // feet on the floor
    this.w = 44;
    this.h = 30;
    this.hp = 2 + Math.min(2, Math.floor(day / 2));
    this.maxHp = this.hp;
    this.speed = 1.1 + Math.min(0.9, day * 0.12);
    this.dir = 1;
    this.attackCd = 0;
    this.flee = 0; // timer: runs from the player after being hit
    this.legPhase = Math.random() * 10;
    this.biteAnim = 0;
  }

  get cx() { return this.x + this.w / 2; }

  update(dt, world, player, now) {
    this.legPhase += dt * 10;
    if (this.attackCd > 0) this.attackCd -= dt;
    if (this.biteAnim > 0) this.biteAnim -= dt;
    if (this.flee > 0) this.flee -= dt;

    // Decide direction: chase the player, unless lit ground blocks the way.
    const toward = player.cx > this.cx ? 1 : -1;
    let move = toward;
    if (this.flee > 0) move = -toward;
    else if (world.litAt(this.cx + toward * 30, this.y - 6, player)) {
      // Light ahead: pace at the edge instead of walking into the glow.
      move = 0;
      // Drift sideways along the edge so it still looks alive.
      this.x += Math.sin(now * 1.3 + this.legPhase) * 0.25;
    }
    this.dir = move !== 0 ? move : toward;
    this.x += move * this.speed;

    // Stay inside the cave, never into the shaft walls.
    if (this.x < 6) this.x = 6;
    if (this.x > CFG.viewW - this.w - 6) this.x = CFG.viewW - this.w - 6;

    // Bite when touching the player.
    const dx = Math.abs(player.cx - this.cx);
    const dy = Math.abs(player.cy - (this.y - 15));
    if (dx < 46 && dy < 48 && this.attackCd <= 0) {
      player.damage(CFG.crawlerDamage, now);
      this.attackCd = 1.1;
      this.biteAnim = 0.3;
      return 'bite';
    }
    return null;
  }
}
