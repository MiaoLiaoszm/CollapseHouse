import { CHIP_COLORS, MAT_CHIP_COLORS, GROUND_SCREEN_Y } from './building.js';

/* 各材质碎屑的观感: 玻璃碎成大量细小高速碎片, 金属少量火花, 石头厚重块, 木头中等 */
const MAT_CHIP_STYLE = {
  glass: { count: 2.4, speed: 1.6, size: 1, bounce: 1 },
  wood:  { count: 1.2, speed: 1.1, size: 2, bounce: 1 },
  stone: { count: 0.9, speed: 0.7, size: 3, bounce: 1 },
  metal: { count: 0.5, speed: 1.3, size: 1, bounce: 1 },
};

export class Particles {
  constructor() {
    this.chips = [];
    this.dust = [];
    this.rings = [];
    this.smoke = [];
    this.flash = 0;
  }

  spawnBlock(sx, sy, block) {
    const colors = MAT_CHIP_COLORS[block.material]
      || CHIP_COLORS[block.key]
      || CHIP_COLORS.stoneM;
    const style = MAT_CHIP_STYLE[block.material];
    const baseCount = Math.max(4, Math.min(12, Math.round((block.w * block.h) / 110)));
    const count = style
      ? Math.max(3, Math.round(baseCount * style.count))
      : baseCount;

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (30 + Math.random() * 130) * (style ? style.speed : 1);
      this.chips.push({
        x: sx + (Math.random() - 0.5) * block.w,
        y: sy + (Math.random() - 0.5) * block.h,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: style
          ? style.size + Math.floor(Math.random() * 2)
          : 2 + Math.floor(Math.random() * 3),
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

  spawnBombBlast(sx, sy, radiusPx) {
    const spread = Math.min(14, radiusPx * 0.12);
    const smokeColors = ['#ffffff', '#f2f2f2', '#dedede', '#e8e8e8'];
    for (let i = 0; i < 24; i++) {
      const life = 1.1 + Math.random() * 0.8;
      this.smoke.push({
        x: sx + (Math.random() - 0.5) * spread,
        y: sy + (Math.random() - 0.5) * spread,
        vx: (Math.random() - 0.5) * 30,
        vy: -28 - Math.random() * 54,
        radius: 5 + Math.random() * 7,
        growth: 10 + Math.random() * 12,
        color: smokeColors[Math.floor(Math.random() * smokeColors.length)],
        life,
        max: life,
        alpha: 0.88,
      });
    }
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

    for (const p of this.smoke) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy -= 14 * dt;
      p.radius += p.growth * dt;
      p.life -= dt;
    }
    this.smoke = this.smoke.filter((p) => p.life > 0);
  }

  draw(g) {
    for (const p of this.smoke) {
      g.globalAlpha = p.alpha * Math.min(1, p.life / p.max * 1.8);
      g.fillStyle = p.color;
      g.beginPath();
      g.ellipse(p.x, p.y, p.radius, p.radius * 0.72, 0, 0, Math.PI * 2);
      g.fill();
    }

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