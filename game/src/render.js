// All drawing: the cave, the light shaft, the miner, the crawlers, the
// darkness-with-holes lighting pass, the HUD, and the title/win/lose screens.
import { CFG, NODE_DEFS, BUILD_DEFS } from './config.js';

const FONT = 'bold 14px system-ui, sans-serif';
const FONT_BIG = 'bold 22px system-ui, sans-serif';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = CFG.viewW;
    this.lightCanvas.height = CFG.viewH;
    this.lctx = this.lightCanvas.getContext('2d');
  }

  draw(game) {
    const ctx = this.ctx;
    const { world, player } = game;
    const now = game.now;
    this.drawCave(ctx, game);
    this.drawShaft(ctx, game);
    this.drawNodes(ctx, game);
    this.drawStructures(ctx, game);
    this.drawLift(ctx, game);
    this.drawCrawlers(ctx, game);
    this.drawPlayer(ctx, game);
    this.drawDarkness(ctx, game);
    this.drawHud(ctx, game);
    if (game.state === 'title') this.drawTitle(ctx, game);
    if (game.state === 'paused') this.drawPaused(ctx, game);
    if (game.state === 'win') this.drawEnd(ctx, game, true);
    if (game.state === 'over') this.drawEnd(ctx, game, false);
    void now;
  }

  // --- world ---------------------------------------------------------------
  drawCave(ctx, game) {
    const { world } = game;
    const day = world.daylight();
    // Rock gradient: slightly warmer by day, cold blue-black by night.
    const g = ctx.createLinearGradient(0, 0, 0, CFG.viewH);
    g.addColorStop(0, mix('#3a2c1e', '#0d0b16', 1 - day));
    g.addColorStop(0.55, mix('#4d3a28', '#14101f', 1 - day));
    g.addColorStop(1, mix('#33241a', '#0a0812', 1 - day));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);

    // Strata bands.
    ctx.globalAlpha = 0.16;
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? '#000' : '#5a4632';
      ctx.fillRect(0, 60 + i * 78 + Math.sin(i * 2.7) * 8, CFG.viewW, 14);
    }
    ctx.globalAlpha = 1;

    // Stalactites from the ceiling.
    ctx.fillStyle = '#4a3826';
    for (const s of world.stalactites) {
      ctx.beginPath();
      ctx.moveTo(s.x - s.w / 2, 0);
      ctx.lineTo(s.x + s.w / 2, 0);
      ctx.lineTo(s.x, s.len);
      ctx.closePath();
      ctx.fill();
    }
    // Stalagmites on the floor.
    ctx.fillStyle = '#3d2f20';
    for (const s of world.stalagmites) {
      ctx.beginPath();
      ctx.moveTo(s.x - s.w / 2, CFG.floorY);
      ctx.lineTo(s.x + s.w / 2, CFG.floorY);
      ctx.lineTo(s.x, CFG.floorY - s.h);
      ctx.closePath();
      ctx.fill();
    }
    // Floor: rocky top edge + dark depth.
    ctx.fillStyle = '#2e2115';
    ctx.fillRect(0, CFG.floorY, CFG.viewW, CFG.viewH - CFG.floorY);
    ctx.fillStyle = '#4d3823';
    ctx.fillRect(0, CFG.floorY, CFG.viewW, 10);
    ctx.fillStyle = '#6b543a';
    for (let x = 14; x < CFG.viewW; x += 46) {
      ctx.fillRect(x, CFG.floorY + 16 + ((x * 7) % 23), 22, 6);
    }
    // Side walls frame the cave mouths crawlers crawl in from.
    ctx.fillStyle = '#1c130c';
    ctx.fillRect(0, 0, 14, CFG.viewH);
    ctx.fillRect(CFG.viewW - 14, 0, 14, CFG.viewH);
  }

  drawShaft(ctx, game) {
    const { world } = game;
    const day = world.daylight();
    const { x0, x1 } = CFG.shaft;
    // The beam from the surface: bright at noon, a faint grey column at night.
    const beam = ctx.createLinearGradient(0, 0, 0, CFG.floorY);
    beam.addColorStop(0, `rgba(255, 244, 200, ${0.55 * day + 0.04})`);
    beam.addColorStop(1, `rgba(255, 240, 190, ${0.16 * day + 0.02})`);
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x0 + 18, 0);
    ctx.lineTo(x1 - 18, 0);
    ctx.lineTo(x1 + 26, CFG.floorY);
    ctx.lineTo(x0 - 26, CFG.floorY);
    ctx.closePath();
    ctx.fill();
    // Shaft walls: rough rock edges framing the opening.
    ctx.fillStyle = '#241a10';
    ctx.fillRect(x0 - 26, 0, 16, CFG.floorY);
    ctx.fillRect(x1 + 10, 0, 16, CFG.floorY);
    // Surface glimpse at the very top.
    ctx.fillStyle = `rgba(190, 225, 255, ${0.5 * day + 0.06})`;
    ctx.fillRect(x0 + 18, 0, x1 - x0 - 36, 10);
    // Dust motes drifting in the beam.
    ctx.fillStyle = `rgba(255, 246, 210, ${0.5 * day + 0.15})`;
    for (const m of world.motes) {
      ctx.fillRect(m.x, m.y, m.s, m.s);
    }
    // "SURFACE" label, below the HUD bar so it never collides with it.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255, 240, 190, ${0.35 + 0.6 * day})`;
    ctx.fillText('▲ SURFACE ▲', (x0 + x1) / 2, 84);
  }

  drawNodes(ctx, game) {
    const { world } = game;
    for (const n of world.nodes) {
      if (!n.alive) continue;
      const def = NODE_DEFS[n.kind];
      const wob = Math.sin(game.now * 2 + n.wobble) * 1.5;
      ctx.save();
      ctx.translate(n.x, n.y);
      if (n.kind === 'ore') {
        ctx.fillStyle = '#5d4a35';
        ctx.beginPath(); ctx.ellipse(0, -12, 26, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = def.color;
        ctx.beginPath(); ctx.arc(-10, -16, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(6, -10, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(12, -20, 4, 0, Math.PI * 2); ctx.fill();
      } else if (n.kind === 'crystal') {
        ctx.fillStyle = 'rgba(127, 231, 255, 0.25)';
        ctx.beginPath(); ctx.arc(0, -16, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8fe9ff';
        this.crystalShape(ctx, -12, -8, 10, 22);
        this.crystalShape(ctx, 4, -6, 12, 30);
        this.crystalShape(ctx, 16, -10, 8, 18);
      } else if (n.kind === 'mushroom') {
        ctx.fillStyle = '#3f6b3a';
        ctx.fillRect(-14, -8, 28, 8);
        for (const [mx, mh] of [[-10, 16], [2, 20], [12, 14]]) {
          ctx.fillStyle = '#e8e36a';
          ctx.beginPath(); ctx.arc(mx, -8 - mh + 8 + wob * 0.3, 9, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#f5f2c0';
          ctx.fillRect(mx - 2, -8 - mh + 8, 4, mh - 6);
        }
      } else if (n.kind === 'timber') {
        ctx.fillStyle = '#6d4a26';
        ctx.fillRect(-22, -16, 44, 8);
        ctx.fillRect(-18, -8, 40, 8);
        ctx.fillStyle = '#a4713d';
        ctx.fillRect(-22, -16, 44, 3);
        ctx.fillRect(-18, -8, 40, 3);
      } else if (n.kind === 'stone') {
        ctx.fillStyle = '#7d8894';
        ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-12, -18); ctx.lineTo(4, -22); ctx.lineTo(16, -8); ctx.lineTo(12, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#9aa3ad';
        ctx.beginPath(); ctx.moveTo(-12, -18); ctx.lineTo(4, -22); ctx.lineTo(10, -14); ctx.lineTo(-4, -12); ctx.closePath(); ctx.fill();
      }
      // Remaining hits as small pips above the node.
      if (n.hp < n.maxHp) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('●'.repeat(n.hp) + '○'.repeat(n.maxHp - n.hp), 0, -40);
      }
      ctx.restore();
    }
  }

  crystalShape(ctx, x, y, w, h) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w / 2, y - h);
    ctx.lineTo(x + w, y);
    ctx.closePath();
    ctx.fill();
  }

  drawStructures(ctx, game) {
    const { world } = game;
    for (const s of world.structures) {
      if (s.kind === 'torch') this.drawTorch(ctx, s.x, s.y - 30, game.now + s.flick);
      else if (s.kind === 'cookfire') {
        ctx.fillStyle = '#5d4a35';
        ctx.beginPath(); ctx.ellipse(s.x, s.y - 4, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8a8f96';
        ctx.beginPath(); ctx.arc(s.x - 14, s.y - 8, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(s.x + 14, s.y - 8, 6, 0, Math.PI * 2); ctx.fill();
        this.drawFlame(ctx, s.x, s.y - 10, 1.4, game.now + s.flick);
      } else if (s.kind === 'platform') {
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(s.x - 60, s.y, 120, 14);
        ctx.fillStyle = '#a4713d';
        ctx.fillRect(s.x - 60, s.y, 120, 4);
        ctx.fillStyle = '#5d3d22';
        for (const bx of [-40, 0, 40]) ctx.fillRect(s.x + bx - 3, s.y, 6, 14);
      }
    }
    // Cave ledges.
    for (const l of CFG.ledges) {
      ctx.fillStyle = '#3a2b1c';
      ctx.fillRect(l.x, l.y, l.w, 14);
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(l.x, l.y, l.w, 5);
      ctx.fillStyle = '#2e2115';
      for (let x = l.x + 8; x < l.x + l.w - 8; x += 26) ctx.fillRect(x, l.y + 14, 8, 10);
    }
  }

  drawTorch(ctx, x, y, t) {
    ctx.strokeStyle = '#6d4a26';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, y + 4); ctx.stroke();
    this.drawFlame(ctx, x, y, 1, t);
  }

  drawFlame(ctx, x, y, scale, t) {
    const flick = Math.sin(t * 9) * 2 + Math.sin(t * 23) * 1.2;
    ctx.fillStyle = 'rgba(255, 140, 40, 0.35)';
    ctx.beginPath(); ctx.arc(x, y - 6, 16 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8c28';
    ctx.beginPath();
    ctx.moveTo(x - 7 * scale, y);
    ctx.quadraticCurveTo(x - 9 * scale, y - 18 * scale, x + flick * 0.4, y - 26 * scale - flick * 0.3);
    ctx.quadraticCurveTo(x + 9 * scale, y - 18 * scale, x + 7 * scale, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(x - 4 * scale, y);
    ctx.quadraticCurveTo(x - 5 * scale, y - 10 * scale, x, y - 16 * scale);
    ctx.quadraticCurveTo(x + 5 * scale, y - 10 * scale, x + 4 * scale, y);
    ctx.closePath(); ctx.fill();
  }

  drawLift(ctx, game) {
    const { world } = game;
    const { x0, x1 } = CFG.shaft;
    const cx = (x0 + x1) / 2;
    // Guide rails up the shaft.
    ctx.strokeStyle = '#4a3a28';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0 + 8, 0); ctx.lineTo(x0 + 8, CFG.floorY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1 - 8, 0); ctx.lineTo(x1 - 8, CFG.floorY); ctx.stroke();
    // Built segments stack from the floor: cage frame + wooden slats.
    const segH = 52;
    for (let i = 0; i < world.liftBuilt; i++) {
      const y = CFG.floorY - (i + 1) * segH;
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(x0 + 10, y, x1 - x0 - 20, segH - 4);
      ctx.fillStyle = '#a4713d';
      ctx.fillRect(x0 + 10, y, x1 - x0 - 20, 5);
      ctx.strokeStyle = '#3d2a18';
      ctx.lineWidth = 3;
      ctx.strokeRect(x0 + 10, y, x1 - x0 - 20, segH - 4);
    }
    // The riding platform (cage floor) — sits on the floor, rises on escape.
    const top = world.liftRideY();
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(x0 + 6, top - 10, x1 - x0 - 12, 12);
    ctx.strokeStyle = '#2e2115';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 6, top - 10, x1 - x0 - 12, 12);
    // Cables from the platform to the surface.
    ctx.strokeStyle = '#9aa3ad';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0 + 16, top - 10); ctx.lineTo(x0 + 16, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1 - 16, top - 10); ctx.lineTo(x1 - 16, 0); ctx.stroke();
    // Progress label, on its own dark pill so it reads over the floor and HUD.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = world.liftBuilt >= CFG.liftSegments
      ? 'LIFT READY — press E here to ride up!'
      : `LIFT ${world.liftBuilt}/${CFG.liftSegments} — build with [4]`;
    const lw = ctx.measureText(label).width + 20;
    ctx.fillStyle = 'rgba(8, 6, 14, 0.78)';
    ctx.fillRect(cx - lw / 2, CFG.floorY + 20, lw, 22);
    ctx.fillStyle = world.liftBuilt >= CFG.liftSegments ? '#ffd94d' : '#e8dcc0';
    ctx.fillText(label, cx, CFG.floorY + 35);
  }

  drawCrawlers(ctx, game) {
    for (const c of game.crawlers) {
      const bob = Math.sin(c.legPhase) * 2;
      ctx.save();
      ctx.translate(c.cx, c.y);
      // Legs.
      ctx.strokeStyle = '#1a1210';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i++) {
        const sw = Math.sin(c.legPhase + i * 1.7) * 6;
        ctx.beginPath(); ctx.moveTo(i * 12, -12); ctx.lineTo(i * 16 + sw, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i * 12, -12); ctx.lineTo(i * 16 - sw, -24); ctx.stroke();
      }
      // Body: dark chitin blob with pale belly.
      ctx.fillStyle = '#241812';
      ctx.beginPath(); ctx.ellipse(0, -14 + bob * 0.4, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a3226';
      ctx.beginPath(); ctx.ellipse(0, -10 + bob * 0.4, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
      // Eyes glow red in the dark.
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath(); ctx.arc(c.dir * 10 - 4, -18 + bob * 0.4, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(c.dir * 10 + 5, -18 + bob * 0.4, 3, 0, Math.PI * 2); ctx.fill();
      // Bite flash.
      if (c.biteAnim > 0) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(c.dir * 18, -12); ctx.lineTo(c.dir * 30, -8); ctx.stroke();
      }
      // HP pips when hurt.
      if (c.hp < c.maxHp) {
        ctx.fillStyle = '#ff3b30';
        for (let i = 0; i < c.hp; i++) ctx.fillRect(-14 + i * 10, -40, 8, 4);
      }
      ctx.restore();
    }
  }

  drawPlayer(ctx, game) {
    const p = game.player;
    const ctx2 = ctx;
    ctx2.save();
    ctx2.translate(p.cx, p.y + p.h);
    const step = Math.sin(p.walkPhase) * (p.vx !== 0 && p.onGround ? 4 : 0);
    // Legs.
    ctx2.fillStyle = '#3a2e22';
    ctx2.fillRect(-9 + step, -16, 7, 16);
    ctx2.fillRect(2 - step, -16, 7, 16);
    // Body: canvas coat.
    ctx2.fillStyle = '#7a5a34';
    ctx2.fillRect(-13, -38, 26, 24);
    ctx2.fillStyle = '#5d4526';
    ctx2.fillRect(-13, -38, 26, 5);
    // Belt + pouch.
    ctx2.fillStyle = '#2e2115';
    ctx2.fillRect(-13, -20, 26, 4);
    // Head + helmet with lamp.
    ctx2.fillStyle = '#e8b98a';
    ctx2.beginPath(); ctx2.arc(0, -44, 9, 0, Math.PI * 2); ctx2.fill();
    ctx2.fillStyle = '#e8c832';
    ctx2.beginPath(); ctx2.arc(0, -46, 10, Math.PI, 0); ctx2.fill();
    ctx2.fillRect(-10, -47, 20, 4);
    ctx2.fillStyle = '#fff7c0';
    ctx2.beginPath(); ctx2.arc(p.facing * 4, -50, 3, 0, Math.PI * 2); ctx2.fill();
    // Eye.
    ctx2.fillStyle = '#1a1210';
    ctx2.fillRect(p.facing * 3 - 1, -45, 3, 3);
    // Pickaxe: rests on shoulder, swings on attack.
    const swing = p.swing > 0 ? (0.25 - p.swing) / 0.25 : 0;
    const ang = -0.9 + swing * 1.9;
    ctx2.save();
    ctx2.translate(p.facing * 10, -30);
    ctx2.rotate(p.facing * ang);
    ctx2.strokeStyle = '#8a6a42';
    ctx2.lineWidth = 3;
    ctx2.beginPath(); ctx2.moveTo(0, 0); ctx2.lineTo(p.facing * 16, -14); ctx2.stroke();
    ctx2.strokeStyle = '#c8ccd2';
    ctx2.lineWidth = 4;
    ctx2.beginPath(); ctx2.moveTo(p.facing * 16, -14); ctx2.quadraticCurveTo(p.facing * 26, -22, p.facing * 24, -8); ctx2.stroke();
    ctx2.restore();
    ctx2.restore();
  }

  // --- lighting ---------------------------------------------------------------
  drawDarkness(ctx, game) {
    const { world, player } = game;
    const day = world.daylight();
    const lc = this.lctx;
    lc.clearRect(0, 0, CFG.viewW, CFG.viewH);
    // Night darkness: up to 0.78 alpha; day still dims the deep a little.
    const dark = 0.78 * (1 - day) + 0.12 * day;
    lc.fillStyle = `rgba(4, 4, 12, ${dark})`;
    lc.fillRect(0, 0, CFG.viewW, CFG.viewH);
    // Punch light holes.
    lc.globalCompositeOperation = 'destination-out';
    for (const s of world.lightSources(player)) {
      const flick = s.r * (0.94 + Math.sin(game.now * 7 + s.x) * 0.05);
      const g = lc.createRadialGradient(s.x, s.y, 8, s.x, s.y, flick);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath(); lc.arc(s.x, s.y, flick, 0, Math.PI * 2); lc.fill();
    }
    // The shaft beam stays visible even at night.
    const { x0, x1 } = CFG.shaft;
    const bg = lc.createLinearGradient(0, 0, 0, CFG.floorY);
    bg.addColorStop(0, `rgba(0,0,0,${0.75 * day + 0.1})`);
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = bg;
    lc.beginPath();
    lc.moveTo(x0 + 18, 0); lc.lineTo(x1 - 18, 0);
    lc.lineTo(x1 + 26, CFG.floorY); lc.lineTo(x0 - 26, CFG.floorY);
    lc.closePath(); lc.fill();
    lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.lightCanvas, 0, 0);
  }

  // --- HUD --------------------------------------------------------------------
  drawHud(ctx, game) {
    const p = game.player;
    const { world } = game;
    // Top bar background.
    ctx.fillStyle = 'rgba(8, 6, 14, 0.72)';
    ctx.fillRect(0, 0, CFG.viewW, 58);
    ctx.fillStyle = 'rgba(8, 6, 14, 0.55)';
    ctx.fillRect(0, CFG.viewH - 64, CFG.viewW, 64);

    // Health + hunger bars.
    this.bar(ctx, 16, 12, 220, 16, p.health / CFG.healthMax, '#e5484d', 'HEALTH');
    this.bar(ctx, 16, 34, 220, 16, p.hunger / CFG.hungerMax, '#f5a623', 'HUNGER');
    if (p.hunger <= 0) {
      ctx.fillStyle = '#ff6b5e';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('STARVING!', 246, 46);
    }

    // Day + phase.
    ctx.fillStyle = '#fff';
    ctx.font = FONT_BIG;
    ctx.textAlign = 'left';
    const phase = world.phaseName();
    const icon = phase === 'Night' ? '☾' : phase === 'Dusk' ? '◐' : '☀';
    ctx.fillText(`DAY ${world.day}  ${icon} ${phase}`, 280, 32);
    // Day progress tick.
    const t = world.timeOfDay();
    ctx.fillStyle = '#3a3348';
    ctx.fillRect(280, 40, 180, 6);
    ctx.fillStyle = phase === 'Night' ? '#7f7fd0' : '#ffd94d';
    ctx.fillRect(280, 40, 180 * t, 6);

    // Objective, top right.
    ctx.textAlign = 'right';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = world.liftBuilt >= CFG.liftSegments ? '#ffd94d' : '#e8dcc0';
    const obj = world.liftBuilt >= CFG.liftSegments
      ? '★ Ride the lift to the surface! [E in the shaft]'
      : `⛏ Build the lift ${world.liftBuilt}/${CFG.liftSegments} — mine ore, cut timber`;
    ctx.fillText(obj, CFG.viewW - 16, 24);
    ctx.font = FONT;
    ctx.fillStyle = '#c9bda0';
    const lamp = p.lampUpgraded ? 'Lamp: BRIGHT ✦' : `Lamp: ${p.inv.crystal}/2 crystals to brighten`;
    ctx.fillText(lamp, CFG.viewW - 16, 44);

    // Inventory chips, bottom left.
    const chips = [
      ['⛏ Ore', p.inv.ore, '#c98a4b'], ['🪵 Wood', p.inv.wood, '#a4713d'],
      ['🪨 Stone', p.inv.stone, '#9aa3ad'], ['🍄 Mushroom', p.inv.mushroom, '#e8e36a'],
      ['🍲 Meal', p.inv.meal, '#ff9a5c'], ['✦ Crystal', p.inv.crystal, '#7fe7ff'],
    ];
    let cx = 16;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    for (const [label, count, color] of chips) {
      const text = `${label} ${count}`;
      const w = ctx.measureText(text).width + 18;
      ctx.fillStyle = 'rgba(20, 16, 28, 0.8)';
      ctx.fillRect(cx, CFG.viewH - 52, w, 26);
      ctx.fillStyle = color;
      ctx.fillRect(cx, CFG.viewH - 52, 4, 26);
      ctx.fillStyle = '#fff';
      ctx.fillText(text, cx + 10, CFG.viewH - 34);
      cx += w + 8;
    }

    // Build menu, bottom right.
    ctx.textAlign = 'right';
    ctx.font = 'bold 13px system-ui, sans-serif';
    const builds = [
      ['1', 'Torch', '2 wood'], ['2', 'Platform', '3 wood'],
      ['3', 'Cookfire', '4 stone+2 wood'], ['4', 'Lift', '3 ore+3 wood'],
    ];
    let bx = CFG.viewW - 16;
    for (const [key, name, cost] of builds) {
      const text = `[${key}] ${name} · ${cost}`;
      const w = ctx.measureText(text).width + 16;
      const afford = this.canAfford(game, key);
      ctx.fillStyle = afford ? 'rgba(40, 60, 30, 0.85)' : 'rgba(30, 22, 28, 0.7)';
      ctx.fillRect(bx - w, CFG.viewH - 52, w, 26);
      ctx.fillStyle = afford ? '#d8f5c0' : '#8a8078';
      ctx.fillText(text, bx - 8, CFG.viewH - 34);
      bx -= w + 8;
    }

    // Controls hint.
    ctx.textAlign = 'center';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#b8ac96';
    ctx.fillText('A/D move · W/Space jump · Click/Space swing pickaxe · E eat / cook / ride · 1–4 build · P pause · M mute', CFG.viewW / 2, CFG.viewH - 8);

    // Toasts.
    ctx.textAlign = 'center';
    let ty = 72;
    for (const toast of game.toasts) {
      ctx.font = 'bold 15px system-ui, sans-serif';
      const w = ctx.measureText(toast.text).width + 24;
      ctx.fillStyle = 'rgba(8, 6, 14, 0.75)';
      ctx.fillRect(CFG.viewW / 2 - w / 2, ty, w, 26);
      ctx.fillStyle = toast.color || '#ffe9a8';
      ctx.fillText(toast.text, CFG.viewW / 2, ty + 18);
      ty += 32;
    }
  }

  canAfford(game, key) {
    const def = Object.values(BUILD_DEFS).find((d) => d.key === key);
    if (!def) return false;
    return Object.entries(def.cost).every(([res, n]) => game.player.inv[res] >= n);
  }

  bar(ctx, x, y, w, h, frac, color, label) {
    ctx.fillStyle = '#1a1420';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, w * frac), h);
    ctx.strokeStyle = '#00000088';
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 5, y + 11);
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(frac * 100)), x + w - 5, y + 11);
    ctx.textAlign = 'left';
  }

  // --- screens ------------------------------------------------------------------
  overlay(ctx, alpha) {
    ctx.fillStyle = `rgba(6, 4, 12, ${alpha})`;
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  }

  drawTitle(ctx, game) {
    this.overlay(ctx, 0.55);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('CINDERDEEP', CFG.viewW / 2, 190);
    ctx.fillStyle = '#e8dcc0';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('A cave survival game — mine the deep, build the lift, escape to the surface.', CFG.viewW / 2, 232);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#c9bda0';
    const lines = [
      'You are a miner trapped at the bottom of a collapsed shaft. The sun only',
      'reaches you as a thin beam of light. Mine ore, crystal and mushrooms,',
      'cut timber, build torches, platforms and a cookfire — then raise the lift',
      'and ride it out. At night the crawlers come, and they hate the light.',
      '',
      'A/D move · W/Space jump · Click swing pickaxe · E eat / cook / ride · 1–4 build',
      '',
      'Click or press Enter to descend',
    ];
    lines.forEach((l, i) => ctx.fillText(l, CFG.viewW / 2, 290 + i * 24));
  }

  drawPaused(ctx) {
    this.overlay(ctx, 0.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('PAUSED', CFG.viewW / 2, CFG.viewH / 2);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press P or Esc to keep digging', CFG.viewW / 2, CFG.viewH / 2 + 34);
  }

  drawEnd(ctx, game, won) {
    this.overlay(ctx, won ? 0.45 : 0.6);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#ffd94d' : '#ff6b5e';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(won ? 'YOU ESCAPED!' : 'THE DEEP KEEPS YOU', CFG.viewW / 2, 220);
    ctx.fillStyle = '#e8dcc0';
    ctx.font = '18px system-ui, sans-serif';
    const s = game.stats;
    const lines = won ? [
      'The lift groans, the light shaft widens, and cold morning air hits your face.',
      `Days underground: ${game.world.day} · Ore mined: ${s.ore} · Crawlers beaten: ${s.crawlers} · Meals cooked: ${s.meals}`,
    ] : [
      'Your lamp gutters out in the dark. Somewhere below, the crawlers stir.',
      `You survived ${game.world.day} day${game.world.day === 1 ? '' : 's'} · Ore mined: ${s.ore} · Crawlers beaten: ${s.crawlers}`,
    ];
    lines.forEach((l, i) => ctx.fillText(l, CFG.viewW / 2, 280 + i * 30));
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('Press R to dig again', CFG.viewW / 2, 380);
  }
}

function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${out[0]}, ${out[1]}, ${out[2]})`;
}
