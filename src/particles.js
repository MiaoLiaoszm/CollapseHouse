import { CHIP_COLORS, GROUND_SCREEN_Y } from './building.js';

export class Particles {
  constructor() {
    this.chips = [];
    this.dust = [];
    this.rings = [];
    this.flash = 0;
  }

  spawnBlock(sx, sy, block) {
    const colors = CHIP_COLORS[block.key] || CHIP_COLORS.stoneM;
    const count = Math.max(4, Math.min(12, Math.round((block.w * block.h) / 110)));

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * 130;
      this.chips.push({
        x: sx + (Math.random() - 0.5) * block.w,
        y: sy + (Math.random() - 0.5) * block.h,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: 2 + Math.floor(Math.random() * 3),
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1.0 + Math.random() * 0.9,
        max: 1.9,
      });
    }

    const dustCount = Math.ceil(count / 2);
    for (let i = 0; i < dustCount; i++) {
      this.dust.push({
        x: sx + (Math.random() - 0.5) * block.w,
        y: sy + (Math.random() - 0.5) * block.h,
        vx: (Math.random() - 0.5) * 26,
        vy: -10 - Math.random() * 26,
        size: 2 + Math.floor(Math.random() * 4),
        color: Math.random() < 0.5 ? '#c8b9a3' : '#a99a86',
        life: 0.45 + Math.random() * 0.5,
        max: 0.95,
        alpha: 0.5,
      });
    }
  }

  spawnBlast(sx, sy, radiusPx) {
    this.rings.push({ x: sx, y: sy, r: 6, maxR: radiusPx, life: 0.34, max: 0.34 });
    this.flash = Math.min(1, this.flash + 0.6);
  }

  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 5);

    // Add slight gravity variation and wind effect
    const wind = 0.5 * Math.sin(performance.now() / 300);

    for (const c of this.chips) {
      c.vy += 320 * dt + Math.random() * 20 * dt;  // Slight variance in fall
      c.vx += wind;  // Wind influence
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.y > GROUND_SCREEN_Y - c.size) {
        c.y = GROUND_SCREEN_Y - c.size;
        c.vy = -c.vy * 0.45;  // Slightly bouncier
        c.vx *= 0.7;  // More friction
        if (Math.abs(c.vy) < 26) c.vy = 0;
      }
      // Add subtle rotation-related color shift
      c.life -= dt;
    }
    this.chips = this.chips.filter((c) => c.life > 0);

    for (const d of this.dust) {
      d.vy += 12 * dt + Math.random() * 8 * dt;
      d.vx += wind * 0.3;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.98;
      d.life -= dt;
      d.vy += 0.5 * dt;  // Slight extra gravity
    }
    this.dust = this.dust.filter((d) => d.life > 0);

    for (const r of this.rings) {
      r.life -= dt;
      const t = 1 - r.life / r.max;
      // Expand with easing then contract
      r.r = 6 + (r.maxR - 6) * t * (1 - t * 0.5);
    }
    this.rings = this.rings.filter((r) => r.life > 0);
  }

  draw(g) {
    for (const d of this.dust) {
      const a = d.alpha * Math.min(1, d.life / d.max * 1.6);
      g.globalAlpha = Math.max(0, a);
      g.fillStyle = d.color;
      g.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
    }

    for (const c of this.chips) {
      g.globalAlpha = Math.max(0, Math.min(1, c.life / 0.35));
      g.fillStyle = c.color;
      g.fillRect(Math.round(c.x), Math.round(c.y), c.size, c.size);
    }
    g.globalAlpha = 1;

    for (const r of this.rings) {
      const a = Math.max(0, r.life / r.max);
      const progress = 1 - r.life / r.max;
      // Pulse stroke width based on life
      const strokeW = 2 + progress * 2;
      const innerAlpha = a * 0.5;
      g.strokeStyle = `rgba(255,224,150,${a * 0.8})`;
      g.lineWidth = strokeW;
      g.beginPath();
      g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      g.stroke();
      // Inner ring for depth
      g.strokeStyle = `rgba(255,255,255,${innerAlpha})`;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(r.x, r.y, Math.max(1, r.r - 2), 0, Math.PI * 2);
      g.stroke();
    }
  }
}