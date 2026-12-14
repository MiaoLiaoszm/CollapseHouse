import { Vec2, Box, Polygon, Circle } from 'planck';

export const PPM = 32;
export const VIEW_W = 480;
export const VIEW_H = 270;
export const VIEW_TOP = VIEW_H / PPM;
export const GROUND_Y = 0.5;
export const GROUND_SCREEN_Y = (VIEW_TOP - GROUND_Y) * PPM;
export const METAL_DEFORMATION_LIMIT = 0.7;

/* ────────────────  颜色调色板  ──────────────── */

const STONE = {
  light:  '#c5d0e2',
  base:   '#8892a0',
  shadow: '#5a6b7c',
  dark:   '#3d4a5e',
  crack:  '#b2bec3',
  dark2:  '#2a3a4a',
  outline:'#1e2730',
};

const ROOF = {
  light:  '#b8956a',
  base:   '#9a7548',
  mid:    '#7e5c34',
  shadow: '#5a3f22',
  dark:   '#3e2a16',
  outline:'#26190b',
};

const BRICK = {
  mortar: '#7a5c44',
  red1:   '#e87d6b',
  red2:   '#d06554',
  red3:   '#b54a3a',
  red4:   '#8a3a29',
  light:  '#f0a588',
  outline:'#5a3c2a',
};

/* ────────────────  方块类型定义  ──────────────── */

export const BLOCK_TYPES = {
  stoneL: { w: 32, h: 24, density: 1.15, friction: 0.72 },
  stoneM: { w: 24, h: 16, density: 1.05, friction: 0.72 },
  stoneS: { w: 16, h: 12, density: 0.95, friction: 0.7  },
  brick:  { w: 16, h: 8,  density: 0.5,  friction: 0.68 },
  // 三角形屋顶石材 — 等腰直角三角形, 两条直角边 32px
  roofTri:    { w: 32, h: 32, density: 1.1,  friction: 0.7, shape: 'triangle' },
  roofTriS:   { w: 24, h: 24, density: 1.0,  friction: 0.7, shape: 'triangle' },
  // 半圆拱形 — 可作圆拱屋顶或装饰, 提升建筑形状多样性
  halfRound:  { w: 32, h: 16, density: 1.1,  friction: 0.7,  shape: 'halfRound' },
  roofTrap:   { w: 32, h: 16, density: 1.1,  friction: 0.7,  shape: 'trapezoid' },
};

/* ── 材质系统 (参考愤怒的小鸟) ──
 * 木头/石头/玻璃/金属, 各有不同密度、摩擦力、恢复系数。
 * 石头重且硬, 木头中等, 玻璃轻易碎, 金属最重最难破坏。
 *
 * 抗爆相关参数:
 *   blastReach  — 冲击波能够波及它的半径倍率, 越大越"远距离就受影响"
 *   blastVuln   — 被直接摧毁的半径倍率, 越大越容易被炸毁
 *   blastFactor — 冲击波吹动速度的倍率, 越大越容易被掀飞
 *   fragility   — 在冲击波范围内随机碎裂的概率, 越大越脆
 */
export const MATERIALS = {
  stone: {
    density: 1.35, friction: 0.78, restitution: 0.02, color: '#c5d0e2', name: '石头',
    blastReach: 0.85, blastVuln: 0.7, blastFactor: 0.55, fragility: 0.05,
  },
  wood: {
    density: 0.52, friction: 0.58, restitution: 0.05, color: '#b9783f', name: '木头',
    blastReach: 1.0, blastVuln: 0.9, blastFactor: 1.15, fragility: 0.3,
  },
  glass: {
    density: 0.30, friction: 0.10, restitution: 0.25, color: '#bfe3f0', name: '玻璃',
    blastReach: 1.25, blastVuln: 1.35, blastFactor: 1.9, fragility: 0.85,
  },
  metal: {
    density: 1.90, friction: 0.42, restitution: 0.03, color: '#d6a52f', name: '金属',
    blastReach: 0.6, blastVuln: 0.45, blastFactor: 0.35, fragility: 0,
  },
};
export const MATERIAL_KEYS = ['stone', 'wood', 'glass', 'metal'];

/* 没有明确材质的构件(障碍物、液体等)使用中性抗爆参数 */
const DEFAULT_BLAST = { blastReach: 1, blastVuln: 1, blastFactor: 1, fragility: 0.1 };

export function getBlastProps(material) {
  return MATERIALS[material] || DEFAULT_BLAST;
}

/* 材质对应的碎片颜色: 让爆炸/破碎的碎屑能看出材质差异 */
export const MAT_CHIP_COLORS = {
  stone: ['#c5d0e2', '#8892a0', '#5a6b7c', '#3d4a5e'],
  wood:  ['#f2c078', '#b9783f', '#754126', '#4d2b20'],
  glass: ['#eaffff', '#d8f0f5', '#a8d8ea', '#7fb8c8'],
  metal: ['#fff2a6', '#d6a52f', '#8c6618', '#4a350c'],
};

/* ── 材质纹理颜色 ── */
const MAT_TEX = {
  stone: { light: '#c5d0e2', base: '#8892a0', shadow: '#5a6b7c', dark: '#3d4a5e', outline: '#1e2730' },
  wood:  { light: '#f2c078', base: '#b9783f', shadow: '#754126', dark: '#4d2b20', outline: '#321b16' },
  glass: { light: '#d8f0f5', base: '#a8d8ea', shadow: '#7fb8c8', dark: '#5a8ca0', outline: '#2a5a6a' },
  metal: { light: '#fff2a6', base: '#d6a52f', shadow: '#8c6618', dark: '#4a350c', outline: '#2c210b' },
};

/* ── 各材质的碎片颜色 ── */
export const CHIP_COLORS = {
  stoneL:    ['#c5d0e2', '#8892a0', '#5a6b7c', '#3d4a5e'],
  stoneM:    ['#c5d0e2', '#8892a0', '#5a6b7c', '#3d4a5e'],
  stoneS:    ['#c5d0e2', '#8892a0', '#5a6b7c', '#3d4a5e'],
  brick:     ['#e87d6b', '#d06554', '#8a3a29', '#f0a588'],
  roofTri:   [ROOF.light, ROOF.base, ROOF.mid, ROOF.shadow],
  roofTriS:  [ROOF.light, ROOF.base, ROOF.mid, ROOF.shadow],
  halfRound: [ROOF.light, ROOF.base, ROOF.mid, ROOF.shadow],
  roofTrap:  [ROOF.light, ROOF.base, ROOF.mid, ROOF.shadow],
};

const SEEDS = {
  stoneL: 11, stoneM: 23, stoneS: 37, brick: 51,
  roofTri: 71, roofTriS: 83, halfRound: 101, roofTrap: 131,
};

/* ────────────────  伪随机数  ──────────────── */

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ────────────────  石材纹理  ──────────────── */

function makeMaterialTexture(w, h, seed, material) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const rnd = mulberry32(seed);
  const tc = MAT_TEX[material] || MAT_TEX.stone;

  g.fillStyle = tc.base;
  g.fillRect(0, 0, w, h);

  if (material === 'wood') {
    // Long, stepped grain lines make even narrow beams read as timber.
    for (let y = 2; y < h - 1; y += 3 + Math.floor(rnd() * 2)) {
      let x = 1;
      let lineY = y;
      while (x < w - 1) {
        const segmentW = Math.min(2 + Math.floor(rnd() * 5), w - 1 - x);
        g.fillStyle = rnd() < 0.35 ? tc.light : tc.shadow;
        g.globalAlpha = rnd() < 0.35 ? 0.65 : 0.75;
        g.fillRect(x, lineY, segmentW, 1);
        if (rnd() < 0.55 && lineY + 1 < h - 1) {
          g.fillStyle = tc.dark;
          g.globalAlpha = 0.55;
          g.fillRect(x, lineY + 1, segmentW, 1);
        }
        x += segmentW;
        lineY = Math.max(1, Math.min(h - 2, lineY + Math.floor(rnd() * 3) - 1));
      }
    }

    if (w >= 16 && h >= 12) {
      const knotX = 5 + Math.floor(rnd() * Math.max(1, w - 10));
      const knotY = 4 + Math.floor(rnd() * Math.max(1, h - 8));
      g.globalAlpha = 0.85;
      g.fillStyle = tc.dark;
      g.fillRect(knotX - 2, knotY, 5, 2);
      g.fillStyle = tc.light;
      g.fillRect(knotX - 1, knotY - 1, 3, 1);
      g.fillStyle = tc.shadow;
      g.fillRect(knotX, knotY, 1, 2);
    }
    g.globalAlpha = 1;
  } else if (material === 'metal') {
    const panelGrad = g.createLinearGradient(0, 0, 0, h);
    panelGrad.addColorStop(0, tc.light);
    panelGrad.addColorStop(0.18, tc.base);
    panelGrad.addColorStop(0.34, '#fff8d2');
    panelGrad.addColorStop(0.52, tc.base);
    panelGrad.addColorStop(0.76, tc.shadow);
    panelGrad.addColorStop(0.88, '#f3cf5b');
    panelGrad.addColorStop(1, tc.dark);
    g.fillStyle = panelGrad;
    g.fillRect(1, 1, w - 2, h - 2);
  } else {
    // Irregular mottling and cracks remain distinctive for stone and glass.
    for (let i = 0; i < Math.ceil((w * h) / 90); i++) {
      const px = Math.floor(rnd() * w);
      const py = Math.floor(rnd() * h);
      g.globalAlpha = 0.22 + rnd() * 0.24;
      g.fillStyle = rnd() < 0.5 ? tc.shadow : tc.light;
      g.fillRect(px, py, 2 + Math.floor(rnd() * 4), 1 + Math.floor(rnd() * 3));
    }
    for (let i = 0; i < w * h * 0.06; i++) {
      const px = Math.floor(rnd() * w);
      const py = Math.floor(rnd() * h);
      g.fillStyle = rnd() < 0.5 ? tc.shadow : tc.dark;
      g.globalAlpha = 0.3 + rnd() * 0.4;
      g.fillRect(px, py, 1, 1);
    }
    g.globalAlpha = 1;

    const cracks = material === 'stone' ? (2 + Math.floor(rnd() * 3)) : (rnd() < 0.6 ? 2 : 0);
    for (let c = 0; c < cracks; c++) {
      let startAngle = rnd() * Math.PI * 2;
      const startDist = rnd() * Math.min(w, h) * 0.4;
      let cx = w / 2 + Math.cos(startAngle) * startDist;
      let cy = h / 2 + Math.sin(startAngle) * startDist;
      const length = Math.floor(Math.min(w, h) * (0.5 + rnd() * 0.5));
      for (let i = 0; i < length; i++) {
        cx = Math.max(1, Math.min(w - 2, Math.round(cx)));
        cy = Math.max(1, Math.min(h - 2, Math.round(cy)));
        g.fillStyle = tc.shadow;
        g.fillRect(cx, cy, 1, 1);
        if (rnd() < 0.25 && i > length * 0.3) {
          const branchLen = Math.floor((length - i) * (0.4 + rnd() * 0.4));
          let bcx = cx, bcy = cy;
          for (let j = 0; j < branchLen; j++) {
            bcx = Math.max(1, Math.min(w - 2, Math.round(bcx)));
            bcy = Math.max(1, Math.min(h - 2, Math.round(bcy)));
            g.fillRect(bcx, bcy, 1, 1);
            bcx += Math.floor(rnd() * 3) - 1;
            bcy += Math.floor(rnd() * 3) - 1;
          }
        }
        startAngle += (rnd() - 0.5) * Math.PI / 4;
        cx += Math.cos(startAngle) * (0.7 + rnd() * 0.6);
        cy += Math.sin(startAngle) * (0.7 + rnd() * 0.6);
      }
    }

    g.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < h; y += 5 + rnd() * 4) {
      g.fillRect(0, y, w, 1);
    }
  }

  g.fillStyle = 'rgba(255,255,255,0.07)';
  g.fillRect(0, 0, w, 1);
  g.fillRect(0, h - 1, w, 1);
  g.fillRect(0, 0, 1, h);
  g.fillRect(w - 1, 0, 1, h);
  g.fillStyle = tc.outline;
  g.fillRect(0, 0, w, 1);
  g.fillRect(0, h - 1, w, 1);
  g.fillRect(0, 0, 1, h);
  g.fillRect(w - 1, 0, 1, h);

  return canvas;
}

/* ────────────────  砖块纹理  ──────────────── */

function makeBrickTexture(w, h, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const rnd = mulberry32(seed);

  const brickW = 8;
  const brickH = 4;
  const mortar = 1;

  // 砂浆底色
  g.fillStyle = BRICK.mortar;
  g.fillRect(0, 0, w, h);

  // 逐砖绘制, 错缝排列
  for (let by = 0; by < h; by += brickH + mortar) {
    const row = Math.floor(by / (brickH + mortar));
    const offset = row % 2 === 0 ? 0 : Math.floor(brickW / 2);

    for (let bx = -offset; bx < w; bx += brickW + mortar) {
      const v = rnd();
      let color;
      if (v < 0.5)       color = BRICK.red1;
      else if (v < 0.75) color = BRICK.red2;
      else if (v < 0.88) color = BRICK.red3;
      else               color = BRICK.light;

      // 砖体
      g.fillStyle = color;
      g.fillRect(bx, by, brickW, brickH);

      // 顶部高光
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(bx, by, brickW, 1);

      // 底部暗边
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(bx, by + brickH - 1, brickW, 1);

      // 左侧暗边
      g.fillStyle = 'rgba(0,0,0,0.08)';
      g.fillRect(bx, by, 1, brickH);

      // 风化斑点
      if (rnd() < 0.2) {
        const wx = bx + Math.floor(rnd() * (brickW - 1));
        const wy = by + Math.floor(rnd() * (brickH - 1));
        g.fillStyle = rnd() < 0.5
          ? 'rgba(255,255,255,0.1)'
          : 'rgba(0,0,0,0.12)';
        g.fillRect(wx, wy, 1, 1);
      }
    }
  }

  // 外描边
  g.fillStyle = BRICK.outline;
  g.fillRect(0, 0, w, 1);
  g.fillRect(0, h - 1, w, 1);
  g.fillRect(0, 0, 1, h);
  g.fillRect(w - 1, 0, 1, h);

  return canvas;
}

/* ────────────────  三角形屋顶纹理  ──────────────── */
/* 等腰直角三角形: 底边 = w, 高 = h, 直角在左下角 → 填充右上三角区域 */

function makeTriangleRoofTexture(size, seed) {
  const w = size;
  const h = size;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const rnd = mulberry32(seed);

  // 先清透明
  g.clearRect(0, 0, w, h);

  // 计算三角形像素掩码: 直角在左下 (0, h-1), 底边到 (w-1, h-1), 顶点在 (0, 0)
  // 实际上我们要的是等腰三角形: 底边在底部, 顶点在顶部中心
  // 底边: y = h-1, x ∈ [0, w-1]; 顶点: (w/2, 0)
  // 左斜边: 从 (0, h-1) 到 (w/2, 0); 右斜边: 从 (w/2, 0) 到 (w-1, h-1)

  const halfW = w / 2;

  function isInTriangle(px, py) {
    // py 从 0(顶) 到 h-1(底)
    // 在 y 行, 三角形宽度: 从 left 到 right
    const ratio = py / (h - 1); // 0 at top, 1 at bottom
    const halfRow = halfW * ratio;
    const left = halfW - halfRow;
    const right = halfW + halfRow;
    return px >= left && px <= right;
  }

  // 填充瓦片纹理
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      if (!isInTriangle(px, py)) continue;

      const ratio = py / (h - 1); // 0 顶部 → 1 底部
      // 从顶部偏亮到底部偏暗
      let color;
      if (ratio < 0.25)      color = ROOF.light;
      else if (ratio < 0.55) color = ROOF.base;
      else if (ratio < 0.8)  color = ROOF.mid;
      else                   color = ROOF.shadow;

      g.fillStyle = color;
      g.fillRect(px, py, 1, 1);

      // 瓦片横纹: 每 4px 一行砂浆
      if (py % 4 === 3) {
        g.fillStyle = ROOF.dark;
        g.globalAlpha = 0.5;
        g.fillRect(px, py, 1, 1);
        g.globalAlpha = 1;
      }

      // 噪点
      if (rnd() < 0.08) {
        g.fillStyle = rnd() < 0.5 ? ROOF.dark : ROOF.light;
        g.globalAlpha = 0.3 + rnd() * 0.3;
        g.fillRect(px, py, 1, 1);
        g.globalAlpha = 1;
      }
    }
  }

  // 瓦片竖缝（错缝）
  for (let py = 0; py < h; py++) {
    const row = Math.floor(py / 4);
    const vOffset = row % 2 === 0 ? 0 : 2;
    for (let vx = vOffset; vx < w; vx += 4) {
      if (isInTriangle(vx, py)) {
        g.fillStyle = ROOF.dark;
        g.globalAlpha = 0.3;
        g.fillRect(vx, py, 1, 1);
        g.globalAlpha = 1;
      }
    }
  }

  // 描边轮廓
  g.fillStyle = ROOF.outline;
  // 左斜边
  for (let py = 0; py < h; py++) {
    const ratio = py / (h - 1);
    const halfRow = halfW * ratio;
    const left = Math.round(halfW - halfRow);
    if (left >= 0 && left < w) g.fillRect(left, py, 1, 1);
    const right = Math.round(halfW + halfRow);
    if (right >= 0 && right < w) g.fillRect(right - 1, py, 1, 1);
  }
  // 底边
  g.fillRect(0, h - 1, w, 1);

  return canvas;
}

/* ────────────────  半圆拱形纹理  ──────────────── */
/* 半圆: 底边在底部, 圆弧向上, 直径=w, 半径=w/2=h */

function makeHalfRoundTexture(size, seed) {
  const w = size;
  const h = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const rnd = mulberry32(seed);

  g.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h; // 圆心在底边中点
  const r = h;

  function isInHalfRound(px, py) {
    const dx = px - cx;
    const dy = py - cy;
    return dx * dx + dy * dy <= r * r;
  }

  // 从底部偏亮到圆弧顶部偏暗
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      if (!isInHalfRound(px, py)) continue;
      const ratio = py / h; // 0 底 → 1 顶(圆弧最高处)
      let color;
      if (ratio < 0.25)      color = ROOF.light;
      else if (ratio < 0.55) color = ROOF.base;
      else if (ratio < 0.8)  color = ROOF.mid;
      else                   color = ROOF.shadow;
      g.fillStyle = color;
      g.fillRect(px, py, 1, 1);
    }
  }

  // 描边轮廓: 底边 + 圆弧两侧
  g.fillStyle = ROOF.outline;
  g.fillRect(0, h - 1, w, 1);
  for (let py = 0; py < h; py++) {
    const rowHalf = Math.floor(Math.sqrt(Math.max(0, r * r - (py - cy) * (py - cy))));
    const left = cx - rowHalf;
    const right = cx + rowHalf;
    if (left >= 0 && left < w) g.fillRect(left, py, 1, 1);
    if (right >= 0 && right < w) g.fillRect(right - 1, py, 1, 1);
  }

  return canvas;
}

function makeTrapezoidRoofTexture(w, h, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const rnd = mulberry32(seed);
  const inset = Math.floor(w / 4);

  for (let py = 0; py < h; py++) {
    const rowInset = Math.round(inset * (1 - py / (h - 1)));
    const left = rowInset;
    const right = w - rowInset;
    let color;
    if (py < h * 0.25) color = ROOF.light;
    else if (py < h * 0.55) color = ROOF.base;
    else if (py < h * 0.8) color = ROOF.mid;
    else color = ROOF.shadow;

    for (let px = left; px < right; px++) {
      g.fillStyle = color;
      g.fillRect(px, py, 1, 1);
      if (py % 4 === 3) {
        g.fillStyle = ROOF.dark;
        g.globalAlpha = 0.5;
        g.fillRect(px, py, 1, 1);
        g.globalAlpha = 1;
      } else if (rnd() < 0.06) {
        g.fillStyle = rnd() < 0.5 ? ROOF.dark : ROOF.light;
        g.fillRect(px, py, 1, 1);
      }
    }

    g.fillStyle = ROOF.outline;
    g.fillRect(left, py, 1, 1);
    g.fillRect(right - 1, py, 1, 1);
  }
  g.fillStyle = ROOF.outline;
  g.fillRect(inset, 0, w - inset * 2, 1);
  g.fillRect(0, h - 1, w, 1);
  return canvas;
}

function makeMaterialShapeTexture(source, material, seed) {
  if (material !== 'wood' && material !== 'metal') return source;

  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const g = canvas.getContext('2d');
  const rnd = mulberry32(seed);
  const { width: w, height: h } = source;
  const tc = MAT_TEX[material];

  g.drawImage(source, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  if (material === 'wood') {
    const grain = g.createLinearGradient(0, 0, 0, h);
    grain.addColorStop(0, '#d59450');
    grain.addColorStop(1, '#754126');
    g.fillStyle = grain;
    g.fillRect(0, 0, w, h);

    for (let y = 2; y < h - 1; y += 3 + Math.floor(rnd() * 2)) {
      g.fillStyle = rnd() < 0.4 ? '#f2c078' : '#4d2b20';
      g.globalAlpha = 0.8;
      let x = 1;
      while (x < w - 1) {
        const segmentW = Math.min(2 + Math.floor(rnd() * 5), w - 1 - x);
        g.fillRect(x, y + Math.floor(rnd() * 3) - 1, segmentW, 1);
        x += segmentW;
      }
    }

    if (w >= 16 && h >= 12) {
      const knotX = 5 + Math.floor(rnd() * Math.max(1, w - 10));
      const knotY = 4 + Math.floor(rnd() * Math.max(1, h - 8));
      g.fillStyle = '#4d2b20';
      g.globalAlpha = 0.9;
      g.fillRect(knotX - 2, knotY, 5, 2);
      g.fillStyle = '#f2c078';
      g.fillRect(knotX - 1, knotY - 1, 3, 1);
    }
  } else {
    const gold = g.createLinearGradient(0, 0, 0, h);
    gold.addColorStop(0, tc.light);
    gold.addColorStop(0.2, tc.base);
    gold.addColorStop(0.36, '#fff8d2');
    gold.addColorStop(0.54, tc.base);
    gold.addColorStop(0.78, tc.shadow);
    gold.addColorStop(0.9, '#f3cf5b');
    gold.addColorStop(1, tc.dark);
    g.fillStyle = gold;
    g.fillRect(0, 0, w, h);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return canvas;
}

/* ────────────────  纹理工厂  ──────────────── */

export function createTextures() {
  const out = {};

  // 为每种材质生成基础方块纹理 (stoneL/stoneM/stoneS/brick 等几何类型)
  for (const mat of MATERIAL_KEYS) {
    out[mat] = {};
    for (const key of ['stoneL', 'stoneM', 'stoneS', 'brick']) {
      const t = BLOCK_TYPES[key];
      out[mat][key] = [0, 1, 2].map((i) =>
        makeMaterialTexture(t.w, t.h, SEEDS[key] + i * 97 + (MATERIAL_KEYS.indexOf(mat) * 1000), mat)
      );
    }
  }

  // 保留向后兼容: stone 纹理也可直接用 out.stoneL 等访问
  out.stoneL = out.stone.stoneL;
  out.stoneM = out.stone.stoneM;
  out.stoneS = out.stone.stoneS;
  out.brick = out.stone.brick;

  out.roofTri = [0, 1, 2].map((i) =>
    makeTriangleRoofTexture(32, SEEDS.roofTri + i * 79)
  );

  out.roofTriS = [0, 1, 2].map((i) =>
    makeTriangleRoofTexture(24, SEEDS.roofTriS + i * 83)
  );

  out.halfRound = [0, 1, 2].map((i) =>
    makeHalfRoundTexture(32, SEEDS.halfRound + i * 107)
  );

  out.roofTrap = [0, 1, 2].map((i) =>
    makeTrapezoidRoofTexture(BLOCK_TYPES.roofTrap.w, BLOCK_TYPES.roofTrap.h, SEEDS.roofTrap + i * 109)
  );

  // Keep the silhouettes while giving timber and steel roofs their material finish.
  for (const mat of MATERIAL_KEYS) {
    out[mat].roofTri = out.roofTri.map((tex, i) =>
      makeMaterialShapeTexture(tex, mat, SEEDS.roofTri + i * 79 + MATERIAL_KEYS.indexOf(mat) * 1000)
    );
    out[mat].roofTriS = out.roofTriS.map((tex, i) =>
      makeMaterialShapeTexture(tex, mat, SEEDS.roofTriS + i * 83 + MATERIAL_KEYS.indexOf(mat) * 1000)
    );
    out[mat].halfRound = out.halfRound.map((tex, i) =>
      makeMaterialShapeTexture(tex, mat, SEEDS.halfRound + i * 107 + MATERIAL_KEYS.indexOf(mat) * 1000)
    );
    out[mat].roofTrap = out.roofTrap.map((tex, i) =>
      makeMaterialShapeTexture(tex, mat, SEEDS.roofTrap + i * 109 + MATERIAL_KEYS.indexOf(mat) * 1000)
    );
  }

  return out;
}

/* ────────────────  物理刚体创建  ──────────────── */

function makeTriangleVertices(w, h) {
  // 等腰三角形: 底边 w, 高 h, 顶点朝上
  // 以几何中心(质心)为原点: 底边在 -h/3, 顶点在 +2h/3
  const hw = w / 2 / PPM;
  const third = h / 3 / PPM;
  return [
    new Vec2(-hw, -third),    // 左下
    new Vec2( hw, -third),    // 右下
    new Vec2(  0, 2 * third), // 顶部中心
  ];
}

function makeHalfRoundVertices(w, h) {
  // 半圆: 底边为直径, 圆弧向上. 以包围盒中心为原点.
  // 底边在包围盒底部 y = -h/2, 圆弧最高点在 y = +h/2
  const r = w / 2 / PPM;        // 半径
  const cy = -h / 2 / PPM;      // 底边相对于包围盒中心的 y
  const segments = 8;
  const verts = [
    new Vec2(-r, cy),           // 底边左
    new Vec2( r, cy),           // 底边右
  ];
  // 圆弧从右往左 (θ 0 → π), 圆心在 (0, cy)
  for (let i = 1; i < segments; i++) {
    const theta = (Math.PI * i) / segments;
    verts.push(new Vec2(r * Math.cos(theta), cy + r * Math.sin(theta)));
  }
  return verts;
}

function makeTrapezoidVertices(w, h) {
  const hw = w / 2 / PPM;
  const hh = h / 2 / PPM;
  const inset = w / 4 / PPM;
  return [
    new Vec2(-hw, -hh),
    new Vec2(hw, -hh),
    new Vec2(hw - inset, hh),
    new Vec2(-hw + inset, hh),
  ];
}

function getLocalPixelVertices(block) {
  const { w, h } = block;
  if (block.shape === 'triangle') {
    return [[-w / 2, -h / 3], [w / 2, -h / 3], [0, h * 2 / 3]];
  }
  if (block.shape === 'halfRound') {
    const radius = w / 2;
    const bottom = -h / 2;
    const vertices = [[-radius, bottom], [radius, bottom]];
    for (let i = 1; i < 8; i++) {
      const angle = Math.PI * i / 8;
      vertices.push([radius * Math.cos(angle), bottom + radius * Math.sin(angle)]);
    }
    return vertices;
  }
  if (block.shape === 'trapezoid') {
    const inset = w / 4;
    return [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2 - inset, h / 2],
      [-w / 2 + inset, h / 2],
    ];
  }
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
}

function isConvex(vertices) {
  let turn = 0;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const c = vertices[(i + 2) % vertices.length];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cross) < 1e-6) continue;
    const direction = Math.sign(cross);
    if (turn !== 0 && direction !== turn) return false;
    turn = direction;
  }
  return turn !== 0;
}

export function deformMetalBlock(block, loadDirection) {
  if (block.material !== 'metal' || !loadDirection || !block.body.getFixtureList()) return false;

  const angle = block.body.getAngle();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const normalX = -(loadDirection.x * cos + loadDirection.y * sin);
  const normalY = -(-loadDirection.x * sin + loadDirection.y * cos);
  const normalLength = Math.hypot(normalX, normalY);
  if (normalLength === 0) return false;
  const nx = normalX / normalLength;
  const ny = normalY / normalLength;

  const original = block.originalPlasticVertices || getLocalPixelVertices(block);
  const current = block.plasticVertices || original.map((vertex) => [...vertex]);
  const maxProjection = Math.max(...current.map(([x, y]) => x * nx + y * ny));
  const edgeTolerance = Math.max(0.35, Math.min(block.w, block.h));
  const maxDent = Math.min(block.w, block.h) * METAL_DEFORMATION_LIMIT;
  const next = current.map((vertex) => [...vertex]);
  let changed = false;

  for (let i = 0; i < current.length; i++) {
    const [x, y] = current[i];
    const weight = Math.max(0, 1 - (maxProjection - (x * nx + y * ny)) / edgeTolerance);
    if (weight <= 0) continue;
    const displacement = Math.hypot(original[i][0] - x, original[i][1] - y);
    const amount = Math.min(2.5 * weight, maxDent - displacement);
    if (amount <= 1e-6) continue;
    next[i][0] -= nx * amount;
    next[i][1] -= ny * amount;
    changed = true;
  }

  if (!changed || !isConvex(next)) return false;

  const fixture = block.body.getFixtureList();
  const shape = Polygon(next.map(([x, y]) => new Vec2(x / PPM, y / PPM)));
  const density = fixture.getDensity();
  const friction = fixture.getFriction();
  const restitution = fixture.getRestitution();
  const isSensor = fixture.isSensor();
  block.body.destroyFixture(fixture);
  block.body.createFixture({
    shape,
    density,
    friction,
    restitution,
    isSensor,
  });
  block.originalPlasticVertices = original;
  block.plasticVertices = next;
  block.body.setAwake(true);
  return true;
}

export function hasReachedMetalDeformationLimit(block) {
  if (
    block.material !== 'metal'
    || !block.originalPlasticVertices
    || !block.plasticVertices
  ) return false;

  const limit = Math.min(block.w, block.h) * METAL_DEFORMATION_LIMIT;
  return block.plasticVertices.some((vertex, index) => {
    const original = block.originalPlasticVertices[index];
    return Math.hypot(vertex[0] - original[0], vertex[1] - original[1]) >= limit - 1e-6;
  });
}

function addBlock(world, textures, blocks, o, rnd, material = 'stone') {
  const w = o.w;
  const h = o.h;
  const def = BLOCK_TYPES[o.key];
  const mat = MATERIALS[material] || MATERIALS.stone;

  // 三角形需要特殊质心偏移
  let cx, cy;
  if (def.shape === 'triangle') {
    // 底边位于 o.yPx, 质心在底边以上 h/3 处
    cx = (o.baseX + o.xRel + w / 2) / PPM;
    cy = GROUND_Y + (o.yPx + h / 3) / PPM;
  } else {
    cx = (o.baseX + o.xRel + w / 2) / PPM;
    cy = GROUND_Y + (o.yPx + h / 2) / PPM;
  }

  const body = world.createBody({
    type: 'dynamic',
    position: new Vec2(cx, cy),
    linearDamping: 0.05,
    angularDamping: 0.35,
    // 刚体需初始为唤醒状态, 才能参与 generateCity 末尾的沉降模拟;
    // 沉降期间会临时锁定旋转, 稳定后再统一休眠。
    awake: true,
    allowSleep: true,
  });

  if (def.shape === 'triangle') {
    const verts = makeTriangleVertices(w, h);
    body.createFixture({
      shape: Polygon(verts),
      density: mat.density,
      friction: mat.friction,
      restitution: mat.restitution,
    });
  } else if (def.shape === 'halfRound') {
    const verts = makeHalfRoundVertices(w, h);
    body.createFixture({
      shape: Polygon(verts),
      density: mat.density,
      friction: mat.friction,
      restitution: mat.restitution,
    });
  } else if (def.shape === 'trapezoid') {
    body.createFixture({
      shape: Polygon(makeTrapezoidVertices(w, h)),
      density: mat.density,
      friction: mat.friction,
      restitution: mat.restitution,
    });
  } else {
    body.createFixture({
      shape: Box(w / 2 / PPM, h / 2 / PPM),
      density: mat.density,
      friction: mat.friction,
      restitution: mat.restitution,
    });
  }

  // 纹理按材质分组: textures[material][key]
  const matTextures = textures[material] || textures.stone;
  const variants = matTextures[o.key] || matTextures.stoneM;
  blocks.push({
    body,
    key: o.key,
    w,
    h,
    shape: def.shape || 'rect',
    material,
    tex: variants[Math.floor(rnd() * variants.length)],
    support: o.support || false,
    deco: o.deco || null,
    flipX: o.flipX || false,
  });
}

/* ────────────────  建筑生成逻辑  ──────────────── */
/*
 * 单幢建筑 — 由多个独立空间模块组合而成:
 *   - 利用石块刚体堆叠搭建不同高度的独立空间
 *   - A形结构: 外侧高支撑 + 中间矮支撑 + 三角屋顶, 形成A字轮廓
 *   - X形结构: 宽窄交替的多层空间, 支撑在不同高度交错, 形成X视觉
 *   - 每个模块自下而上: 地面 → 块状支撑 → 柱间砖墙(可选) → 横梁/屋顶
 *   - 所有支撑由独立刚体自下而上堆叠, 保证楼层载荷能够传递到地面
 */

/* ── 楼层支撑尺寸 ── */
const PW = BLOCK_TYPES.brick.w;
const TALL_H = 72;
const MID_H = 48;
const SHORT_H = 28;
const HUGE_H = 96;

/* ── 屋顶生成 ── */
function buildRoof(world, textures, blocks, baseX, wPx, topY, rnd, style = 0, material = 'stone') {
  if (rnd() < 0.2) {
    buildTrapezoidRoof(world, textures, blocks, baseX, wPx, topY, rnd, material);
    return;
  }
  const halfRoundChance = style === 1 ? 0.75 : style === 2 ? 0.15 : 0.35;
  if (rnd() < halfRoundChance) {
    buildHalfRoundRoof(world, textures, blocks, baseX, wPx, topY, rnd, material);
    return;
  }

  const bigW = BLOCK_TYPES.roofTri.w;    // 32
  const smallW = BLOCK_TYPES.roofTriS.w; // 24

  let nTiles = Math.max(2, Math.round(wPx / smallW) - 1);
  // 瓦片总宽必须落在建筑宽度内: 超出部分会悬在横梁之外, 失去支撑而坠落
  while (nTiles > 2 && (nTiles - 2) * smallW + 2 * bigW > wPx) nTiles--;
  const sizes = new Array(nTiles).fill(smallW);
  const mid = Math.floor(nTiles / 2);
  sizes[mid] = bigW;
  if (nTiles % 2 === 0 && mid - 1 >= 0) sizes[mid - 1] = bigW;

  const totalW = sizes.reduce((sum, s) => sum + s, 0);
  const maxOverhang = Math.min(8, Math.floor((wPx - totalW) / 2) + 4);
  const overhang = rnd() < 0.5 ? Math.round((rnd() - 0.5) * maxOverhang * 2) : 0;
  let x = Math.round((wPx - totalW) / 2) + overhang;
  // 限制屋顶落在建筑宽度内, 保证每一块瓦片都压在下方横梁上
  if (x < 0) x = 0;
  if (x + totalW > wPx) x = wPx - totalW;

  for (const size of sizes) {
    addBlock(world, textures, blocks, {
      key: size === bigW ? 'roofTri' : 'roofTriS',
      baseX,
      xRel: x,
      yPx: topY,
      w: size,
      h: size,
    }, rnd, material);
    x += size;
  }
}

function buildTrapezoidRoof(world, textures, blocks, baseX, wPx, topY, rnd, material = 'stone') {
  const tileW = BLOCK_TYPES.roofTrap.w;
  const tileH = BLOCK_TYPES.roofTrap.h;
  const gap = 1;
  const maxTiles = Math.max(1, Math.floor((wPx + gap) / (tileW + gap)));
  const nTiles = Math.max(1, Math.min(maxTiles, Math.round(wPx / tileW) - (rnd() < 0.5 ? 1 : 0)));
  const totalW = nTiles * tileW + (nTiles - 1) * gap;
  let x = Math.round((wPx - totalW) / 2);

  for (let i = 0; i < nTiles; i++) {
    addBlock(world, textures, blocks, {
      key: 'roofTrap',
      baseX,
      xRel: x,
      yPx: topY,
      w: tileW,
      h: tileH,
    }, rnd, material);
    x += tileW + gap;
  }
}

function buildHalfRoundRoof(world, textures, blocks, baseX, wPx, topY, rnd, material = 'stone') {
  const halfW = BLOCK_TYPES.halfRound.w; // 32
  const halfH = BLOCK_TYPES.halfRound.h; // 16
  // 相邻拱瓦留 1px 缝隙: 零间隙时相邻拱瓦的平底角点会互相接触,
  // 求解器为消除穿透会横向推开它们, 半圆体因此滑动、倾覆。
  const gap = 1;
  // 瓦片总宽必须落在建筑宽度内: 超出部分会悬在横梁之外, 失去支撑而滚落
  const maxTiles = Math.max(1, Math.floor((wPx + gap) / (halfW + gap)));
  const nTiles = Math.max(1, Math.min(maxTiles, Math.round(wPx / halfW) - (rnd() < 0.5 ? 1 : 0)));
  const totalW = nTiles * halfW + (nTiles - 1) * gap;
  const maxOverhang = Math.min(6, Math.floor((wPx - totalW) / 2) + 3);
  const overhang = rnd() < 0.4 ? Math.round((rnd() - 0.5) * maxOverhang * 2) : 0;
  let x = Math.round((wPx - totalW) / 2) + overhang;
  // 限制屋顶落在建筑宽度内, 保证每一块瓦片都压在下方横梁上
  if (x < 0) x = 0;
  if (x + totalW > wPx) x = wPx - totalW;

  for (let i = 0; i < nTiles; i++) {
    addBlock(world, textures, blocks, {
      key: 'halfRound',
      baseX,
      xRel: x,
      yPx: topY,
      w: halfW,
      h: halfH,
    }, rnd, material);
    x += halfW + gap;
  }
}

/* ── 楼层支撑生成 ──
 * 使用与砖墙相同的独立砖块刚体逐块堆叠, 避免细长柱体悬空或失稳。
 */
function buildColumn(world, textures, blocks, baseX, xRel, yBase, height, rnd, material = 'stone') {
  const blockType = BLOCK_TYPES.brick;
  const count = Math.ceil(height / blockType.h);

  for (let i = 0; i < count; i++) {
    addBlock(world, textures, blocks, {
      key: 'brick',
      baseX,
      xRel,
      yPx: yBase + i * blockType.h,
      w: blockType.w,
      h: blockType.h,
      support: true,
    }, rnd, material);
  }

  return yBase + count * blockType.h;
}

/* ── 分块填充墙 ──
 * 每个刚体最多覆盖 2×2 块砖，块与块之间留出极窄缝隙以避免接触求解时互相推挤。
 */
function addWall(world, textures, blocks, o, rnd, material = 'stone') {
  const t = BLOCK_TYPES.brick;
  const mat = MATERIALS[material] || MATERIALS.stone;
  const matTextures = textures[material] || textures.stone;
  const variants = matTextures.brick || matTextures.stoneM;
  const maxCols = 2;
  const maxRows = 2;
  const seam = 0.5;

  for (let row = 0; row < o.rows; row += maxRows) {
    const rows = Math.min(maxRows, o.rows - row);
    for (let col = 0; col < o.cols; col += maxCols) {
      const cols = Math.min(maxCols, o.cols - col);
      const w = cols * t.w - seam;
      const h = rows * t.h - seam;
      const xRel = o.xRel + col * t.w;
      const yPx = o.yPx + row * t.h;
      const cx = (o.baseX + xRel + w / 2) / PPM;
      const cy = GROUND_Y + (yPx + h / 2) / PPM;

      const body = world.createBody({
        type: 'dynamic',
        position: new Vec2(cx, cy),
        linearDamping: 0.05,
        angularDamping: 0.35,
        awake: true,
        allowSleep: true,
      });

      body.createFixture({
        shape: Box(w / 2 / PPM, h / 2 / PPM),
        density: mat.density,
        friction: mat.friction,
        restitution: mat.restitution,
      });

      const tiles = new Array(cols * rows);
      for (let i = 0; i < tiles.length; i++) {
        tiles[i] = variants[Math.floor(rnd() * variants.length)];
      }

      blocks.push({
        body,
        key: 'brick',
        w,
        h,
        shape: 'wall',
        material,
        cols,
        rows,
        tileW: t.w,
        tileH: t.h,
        tex: tiles[0],
        tiles,
        deco: null,
        flipX: false,
      });
    }
  }
}

/* ── 砖墙填充 ──
 * 按 16×8 砖块尺寸计算填充区域，由 addWall 分成小型刚体。
 */
function buildFill(world, textures, blocks, baseX, fillLeft, fillRight, yPx, hPx, rnd, material = 'stone') {
  const t = BLOCK_TYPES.brick;
  // 与两侧支撑留 1px 缝隙: 墙若紧贴支撑侧面, 水平接触会把支撑横向推倒
  const inset = 1;
  const cols = Math.floor((fillRight - fillLeft - inset * 2) / t.w);
  const rows = Math.floor(hPx / t.h);
  if (cols <= 0 || rows <= 0) return;

  addWall(world, textures, blocks, {
    baseX,
    xRel: fillLeft + inset,
    yPx,
    cols,
    rows,
  }, rnd, material);
}

/* ── 横梁/过梁 ──
 * 关键物理修正: 横梁跨越柱间空隙时, 若由一块块独立石块拼接, 中间石块
 * 下方没有任何支撑, 会在重力作用下整体坠落(即"悬空物件")。
 * 因此这里把整根横梁生成为一个刚体(单一 Box), 由两端支撑承托, 形成
 * 真正的梁。渲染时仍按 stoneS 纹理平铺, 视觉与原来一致。
 */
function buildLintel(world, textures, blocks, baseX, leftX, rightX, topY, rnd, material = 'stone') {
  const lintelW = rightX - leftX;
  if (lintelW <= 0) return;
  const t = BLOCK_TYPES.stoneS; // 16x12
  addBeam(world, textures, blocks, {
    key: 'stoneS',
    baseX,
    xRel: leftX,
    yPx: topY,
    w: lintelW,
    h: t.h,
  }, rnd, material);
}

/* ── 单刚体横梁 ──
 * 整根横梁是一个动态刚体, 底部与支撑顶面精确贴合, 由两端支撑承托。
 * 渲染时按 tileW 平铺纹理。
 */
function addBeam(world, textures, blocks, o, rnd, material = 'stone') {
  const w = o.w;
  const h = o.h;
  const mat = MATERIALS[material] || MATERIALS.stone;
  const cx = (o.baseX + o.xRel + w / 2) / PPM;
  const cy = GROUND_Y + (o.yPx + h / 2) / PPM;

  const body = world.createBody({
    type: 'dynamic',
    position: new Vec2(cx, cy),
    linearDamping: 0.05,
    angularDamping: 0.35,
    // 与普通构件一致: 需唤醒参与沉降模拟, 沉降后统一休眠。
    awake: true,
    allowSleep: true,
  });

  body.createFixture({
    shape: Box(w / 2 / PPM, h / 2 / PPM),
    density: mat.density,
    friction: mat.friction,
    restitution: mat.restitution,
  });

  const matTextures = textures[material] || textures.stone;
  const variants = matTextures[o.key] || matTextures.stoneS;
  const def = BLOCK_TYPES[o.key];
  blocks.push({
    body,
    key: o.key,
    w,
    h,
    shape: 'beam',
    tileW: def ? def.w : 16,
    material,
    tex: variants[Math.floor(rnd() * variants.length)],
    deco: null,
    flipX: false,
  });
}

/* ── A形结构模块 ──
 * 外侧两组高支撑 + 中间一组矮支撑,
 * 矮柱上铺横梁, 长柱顶架三角屋顶 → A字轮廓
 * 砖墙从地面一直铺到长柱顶(保证每块砖都有下层支撑),
 * 矮柱前方留出门洞(矮柱区域 0~28 高度不铺砖)
 */
function moduleAShape(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  // 确保建筑总高度至少达到屏幕 3/4 (minHeightPx)
  const outerH = Math.max(TALL_H, minHeightPx);  // 外柱至少 202px
  const innerH = Math.max(SHORT_H, minHeightPx * 0.35); // 中柱至少约 70px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高

  // 左外柱(承重柱用外层材质), 记录实际柱顶高度
  const outerTopL = buildColumn(world, textures, blocks, baseX, 0, 0, outerH, rnd, colOuter);
  // 右外柱
  const outerTopR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, outerH, rnd, colOuter);
  const outerTop = Math.max(outerTopL, outerTopR);

  // 中间矮柱: 1根, 居中, 对齐到砖宽倍数(独立矮柱, 顶部自由)
  const midSpace = wPx - 2 * PW;
  const midX = Math.round(midSpace / 2 / 16) * 16 + PW;
  buildColumn(world, textures, blocks, baseX, midX, 0, innerH, rnd, colInner);

  // 顶横梁: 整根单刚体, 架在左右外柱真实柱顶上
  buildLintel(world, textures, blocks, baseX, 0, wPx, outerTop, rnd, roof);

  // 战略性砖墙: 在左右长柱内侧到中柱之间, 从地面铺到柱高的 60%,
  // 占满柱间大部分, 分隔出左右两个独立下层空间, 上方保持开放.
  const wallH = Math.round(outerH * 0.6);
  if (midX - PW >= 32) {
    buildFill(world, textures, blocks, baseX, PW, midX - 2, 0, wallH, rnd, wall);
  }
  if (wPx - PW - (midX + PW) >= 32) {
    buildFill(world, textures, blocks, baseX, midX + PW + 2, wPx - PW, 0, wallH, rnd, wall);
  }

  // 长柱顶屋顶, 压在横梁顶面
  buildRoof(world, textures, blocks, baseX, wPx, outerTop + lintelH, rnd, 0, roof);
}

/* ── X形结构模块 ──
 * 下层宽, 上层窄,
 * 下层横梁兼作上层地面, 形成X交叉视觉
 * 下层: 左右中柱 + 砖墙(地面到柱顶) + 横梁
 * 上层: 在下层横梁顶面上, 内收位置立短柱 + 小屋顶
 */
function moduleXShape(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  // 计算各段柱高度: 下层用外柱 lowerH, 上层用内柱 upperH
  const lowerH = Math.max(MID_H, minHeightPx * 0.5);    // 下层至少约 101px
  const upperH = Math.max(SHORT_H, minHeightPx * 0.4);  // 上层至少约 81px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高

  // ── 下层 ──
  const lowerTopL = buildColumn(world, textures, blocks, baseX, 0, 0, lowerH, rnd, colOuter);
  const lowerTopR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, lowerH, rnd, colOuter);
  const lowerTop = Math.max(lowerTopL, lowerTopR);

  // 下层填充墙: 在左右中柱内侧, 从地面铺到下层高度的 60%, 占满柱间大部分,
  // 分隔出下层左右两个独立空间, 中间保持开放.
  const lowerWallH = Math.round(lowerH * 0.6);
  const lowerGap = wPx - 2 * PW;
  const lowerSeg = Math.round(lowerGap * 0.42);
  if (lowerGap >= 32) {
    buildFill(world, textures, blocks, baseX, PW, PW + lowerSeg, 0, lowerWallH, rnd, wall);
    buildFill(world, textures, blocks, baseX, wPx - PW - lowerSeg, wPx - PW, 0, lowerWallH, rnd, wall);
  }

  // 下层横梁: 整根单刚体, 架在左右中柱真实柱顶上, 兼作上层地面
  buildLintel(world, textures, blocks, baseX, 0, wPx, lowerTop, rnd, roof);
  const floorY = lowerTop + lintelH; // 下层横梁顶面

  // ── 上层 ──
  // 上层内收: 左右各内收
  const inset = Math.max(16, Math.round(wPx * 0.2));
  const upperLeft = Math.round(inset / 16) * 16;
  const upperRight = wPx - Math.round(inset / 16) * 16 - PW;
  const upperW = upperRight - upperLeft + PW;

  // 上层左右短柱(站在下层横梁顶面), 记录实际柱顶
  const upperTopL = buildColumn(world, textures, blocks, baseX, upperLeft, floorY, upperH, rnd, colInner);
  const upperTopR = buildColumn(world, textures, blocks, baseX, upperRight, floorY, upperH, rnd, colInner);
  const upperTop = Math.max(upperTopL, upperTopR);

  // 上层填充墙: 在上层短柱内侧, 从上层地面铺到上层高度的 60%.
  const upperWallH = Math.round(upperH * 0.6);
  const upperGap = upperRight - upperLeft - PW;
  const upperSeg = Math.round(upperGap * 0.42);
  if (upperGap >= 32) {
    buildFill(world, textures, blocks, baseX, upperLeft + PW, upperLeft + PW + upperSeg, floorY, upperWallH, rnd, wall);
    buildFill(world, textures, blocks, baseX, upperRight - upperSeg, upperRight, floorY, upperWallH, rnd, wall);
  }

  // 上层横梁: 架在两根短柱真实柱顶上, 支撑小屋顶
  buildLintel(world, textures, blocks, baseX, upperLeft, upperRight + PW, upperTop, rnd, roof);

  // 上层小屋顶(压在横梁顶面)
  buildRoof(world, textures, blocks, baseX + upperLeft, upperW, upperTop + lintelH, rnd, 0, roof);
}

/* ── 多层塔结构模块 ──
 * 用刚体块堆叠做主承重, 中间分段填充独立空间:
 *   底层: 支撑块堆到全高, 砖墙填充下半部分
 *   中层: 横梁分隔, 上半部分形成独立空间
 *   顶部: 三角屋顶
 */
function moduleTower(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  // 确保建筑总高度至少达到屏幕 3/4 (minHeightPx)
  const fullH = Math.max(TALL_H, minHeightPx);  // 主柱至少 202px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高

  // 左右长柱(承重柱用外层材质), 记录实际柱顶
  const topL = buildColumn(world, textures, blocks, baseX, 0, 0, fullH, rnd, colOuter);
  const topR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, fullH, rnd, colOuter);
  const top = Math.max(topL, topR);

  // 底层填充墙: 在左右长柱内侧, 从地面铺到主柱高度的 60%, 占满两侧柱间,
  // 分隔出底层左右两个独立空间, 中间上方保持通高大厅.
  const lowerWallH = Math.round(fullH * 0.6);
  const gap = wPx - 2 * PW;
  const seg = Math.round(gap * 0.42);
  if (gap >= 32) {
    buildFill(world, textures, blocks, baseX, PW, PW + seg, 0, lowerWallH, rnd, wall);
    buildFill(world, textures, blocks, baseX, wPx - PW - seg, wPx - PW, 0, lowerWallH, rnd, wall);
  }

  // 顶横梁: 整根单刚体, 架在左右长柱真实柱顶上
  buildLintel(world, textures, blocks, baseX, 0, wPx, top, rnd, roof);

  // 顶部屋顶, 压在横梁顶面
  buildRoof(world, textures, blocks, baseX, wPx, top + lintelH, rnd, 0, roof);
}

/* ── 双层A形结构 ──
 * 底层宽A形(中柱+短柱), 上层在矮柱横梁上再叠一个窄A形
 * 所有上层结构站在底层横梁顶面上
 */
function moduleDoubleA(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  // 确保建筑总高度(底层+横梁+上层+屋顶)至少达到屏幕 3/4 (minHeightPx)
  const lowerH = Math.max(MID_H, minHeightPx * 0.45);       // 底层至少约 91px
  const upperShortH = Math.max(SHORT_H, minHeightPx * 0.25); // 上层短柱至少约 50px
  const upperTallH = Math.max(MID_H, minHeightPx * 0.45);   // 上层高柱至少约 91px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高

  // 底层左右中柱(承重柱用外层材质), 记录实际柱顶
  const lowerTopL = buildColumn(world, textures, blocks, baseX, 0, 0, lowerH, rnd, colOuter);
  const lowerTopR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, lowerH, rnd, colOuter);
  const lowerTop = Math.max(lowerTopL, lowerTopR);

  // 底层中间短柱(独立矮柱, 顶部自由)
  const midX = Math.round((wPx - PW) / 2 / 16) * 16;
  buildColumn(world, textures, blocks, baseX, midX, 0, upperShortH, rnd, colInner);

  // 底层填充墙: 在左右中柱内侧到中间短柱之间, 从地面铺到底层高度的 60%,
  // 分隔出底层左右两个独立空间, 中间保持开放.
  const lowerWallH = Math.round(lowerH * 0.6);
  const lowerGap = wPx - 2 * PW;
  const lowerSeg = Math.round(lowerGap * 0.42);
  if (lowerGap >= 32) {
    buildFill(world, textures, blocks, baseX, PW, PW + lowerSeg, 0, lowerWallH, rnd, wall);
    buildFill(world, textures, blocks, baseX, wPx - PW - lowerSeg, wPx - PW, 0, lowerWallH, rnd, wall);
  }

  // 底层横梁: 整根单刚体, 架在左右中柱真实柱顶上(兼作上层地面)
  buildLintel(world, textures, blocks, baseX, 0, wPx, lowerTop, rnd, roof);
  const floorY = lowerTop + lintelH; // 底层横梁顶面

  // 上层: 在底层横梁顶面上, 内收位置再建一个窄A形
  const inset = Math.max(16, Math.round(wPx * 0.18));
  const uLeft = Math.round(inset / 16) * 16;
  const uRight = wPx - Math.round(inset / 16) * 16 - PW;
  const uW = uRight - uLeft + PW;

  // 上层左右中柱(站在底层横梁顶面), 记录实际柱顶
  const uTopL = buildColumn(world, textures, blocks, baseX, uLeft, floorY, upperTallH, rnd, colOuter);
  const uTopR = buildColumn(world, textures, blocks, baseX, uRight, floorY, upperTallH, rnd, colOuter);
  const uTop = Math.max(uTopL, uTopR);

  // 上层中间短柱
  const uMidX = uLeft + Math.round((uRight - uLeft) / 2 / 16) * 16;
  if (uMidX > uLeft + PW && uMidX < uRight) {
    buildColumn(world, textures, blocks, baseX, uMidX, floorY, upperShortH, rnd, colInner);
    // 上层填充墙: 仅在上层短柱两侧, 从上层地面铺到上层高度的 60%.
    const upperWallH = Math.round(upperTallH * 0.6);
    const upperGap = uRight - uLeft - 2 * PW;
    const upperSeg = Math.round(upperGap * 0.42);
    if (upperGap >= 32) {
      buildFill(world, textures, blocks, baseX, uLeft + PW, uLeft + PW + upperSeg, floorY, upperWallH, rnd, wall);
      buildFill(world, textures, blocks, baseX, uRight - upperSeg, uRight, floorY, upperWallH, rnd, wall);
    }
  } else {
    // 上层太窄, 只在底部铺一层薄砖装饰
    if (uRight - uLeft - PW >= 32) {
      buildFill(world, textures, blocks, baseX, uLeft + PW, uRight, floorY, BLOCK_TYPES.brick.h, rnd, wall);
    }
  }

  // 上层横梁: 架在两根上层中柱真实柱顶上, 支撑上层屋顶
  buildLintel(world, textures, blocks, baseX, uLeft, uRight + PW, uTop, rnd, roof);

  // 上层屋顶(压在横梁顶面)
  buildRoof(world, textures, blocks, baseX + uLeft, uW, uTop + lintelH, rnd, 0, roof);
}

/* ── Arcade 拱廊列柱厅 ──
 * 一排等距块状支撑 + 贯通横梁 + 屋顶, 下方全留空形成长条通道(独立空间),
 * 两端砖墙封口形成两个小房间。支撑皆站在地面 y=0 上。
 */
function moduleArcade(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  const colH = Math.max(MID_H, minHeightPx); // 支撑至少 202px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高

  // 3~5 组支撑, 等距布置, 位置对齐到 16px 砖宽
  const nCols = 3 + Math.floor(rnd() * 3);
  const span = wPx - 2 * PW;
  const step = span / (nCols - 1);

  const colXs = [];
  let colTop = 0;
  for (let i = 0; i < nCols; i++) {
    const xRel = Math.round(i * step / 16) * 16;
    colXs.push(xRel);
    const t = buildColumn(world, textures, blocks, baseX, xRel, 0, colH, rnd, colOuter);
    if (i === 0) colTop = t;
    else colTop = Math.max(colTop, t);
  }

  // 贯通横梁: 整根单刚体, 跨越整个建筑宽度, 架在所有柱顶(用第四种材质 colInner)
  buildLintel(world, textures, blocks, baseX, 0, wPx, colTop, rnd, colInner);

  // 柱间填充墙: 每个相邻柱间, 从地面铺到柱高的 60%, 占满柱间,
  // 分隔出每个柱间的独立下层空间, 中间上方保持通高开放.
  const colWallH = Math.round(colH * 0.6);
  for (let i = 0; i < colXs.length - 1; i++) {
    const left = colXs[i] + PW;
    const right = colXs[i + 1];
    // 柱间只要容得下一块砖就铺填充墙, 确保 wall 材质总有实体(四种材质齐全)
    if (right - left >= 16) {
      buildFill(world, textures, blocks, baseX, left, right, 0, colWallH, rnd, wall);
    }
  }

  // 屋顶架在横梁顶面, 跨度覆盖整个建筑宽度, 两端压在端柱上。
  buildRoof(world, textures, blocks, baseX, wPx, colTop + lintelH, rnd, 0, roof);
}

/* ── Gatehouse 门楼 ──
 * 左右两组高支撑撑起下层大门空间(独立通道), 上层在门梁顶面再建
 * 支撑块+横梁+砖房+屋顶, 形成上层厅堂与两侧小室。支撑站在
 * 地面或下层横梁顶面上, 保证静力平衡。
 */
function moduleGatehouse(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  const gateH = Math.max(HUGE_H, minHeightPx * 0.6); // 下层支撑至少约 120px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高
  const upperH = Math.max(MID_H, minHeightPx * 0.3); // 上层支撑至少约 60px

  // 左右特长柱站在地面, 构成下层大门, 记录实际柱顶
  const gateTopL = buildColumn(world, textures, blocks, baseX, 0, 0, gateH, rnd, colOuter);
  const gateTopR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, gateH, rnd, colOuter);
  const gateTop = Math.max(gateTopL, gateTopR);

  // 下层填充墙: 在两端特长柱内侧, 从地面铺到下层高度的 50%, 分隔出下层左右两个独立侧厅,
  // 中间大门保持开放.
  const lowerWallH = Math.round(gateH * 0.5);
  const sideGap = PW * 2; // 每侧留出柱宽的空间给砖墙
  if (sideGap >= 32) {
    buildFill(world, textures, blocks, baseX, PW, PW + sideGap, 0, lowerWallH, rnd, wall);
    buildFill(world, textures, blocks, baseX, wPx - PW - sideGap, wPx - PW, 0, lowerWallH, rnd, wall);
  }

  // 下层门梁(大门上方过梁, 整根单刚体, 架在两端特长柱真实柱顶上, 用砖墙材质)
  buildLintel(world, textures, blocks, baseX, 0, wPx, gateTop, rnd, wall);
  const upperTop = gateTop + lintelH; // 下层门梁顶面 = 上层地面

  // 上层: 两端支撑站在下层门梁顶面, 中间留大厅空间, 记录实际柱顶
  const upTopL = buildColumn(world, textures, blocks, baseX, PW, upperTop, upperH, rnd, colInner);
  const upTopR = buildColumn(world, textures, blocks, baseX, wPx - 2 * PW, upperTop, upperH, rnd, colInner);
  const upTop = Math.max(upTopL, upTopR);

  // 上层横梁: 整根单刚体, 跨越整个建筑宽度(架在两根短柱顶), 支撑整个屋顶
  buildLintel(world, textures, blocks, baseX, 0, wPx, upTop, rnd, roof);

  // 上层填充墙: 在上层短柱外侧到建筑边缘, 从上层地面铺到上层高度的一半,
  // 分隔出上层左右两个独立小室.
  const upperWallH = Math.round(upperH * 0.5);
  const upperSideGap = wPx - (wPx - 2 * PW) - PW; // 右侧短柱右侧到边缘
  if (upperSideGap >= 32) {
    buildFill(world, textures, blocks, baseX, 0, PW, upperTop, upperWallH, rnd, wall);
    buildFill(world, textures, blocks, baseX, wPx - PW, wPx, upperTop, upperWallH, rnd, wall);
  }

  // 屋顶架在上层横梁顶面
  buildRoof(world, textures, blocks, baseX, wPx, upTop + lintelH, rnd, 0, roof);
}

/* ── Cross 十字厅 ──
 * 左右主支撑 + 中间两组矮支撑, 将内部切分为左/中/右 三个独立垂直空间,
 * 贯通长梁锁定顶部, 屋顶压在主支撑与横梁上。中间短支撑顶面以下留空,
 * 形成中厅通高空间, 两侧由短柱+砖墙分隔出侧厅。
 */
function moduleCross(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  const colH = Math.max(TALL_H, minHeightPx); // 主支撑至少 202px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高
  const midColH = Math.max(SHORT_H, minHeightPx * 0.25); // 中柱至少约 50px

  // 左右主长柱站在地面, 记录实际柱顶
  const topL = buildColumn(world, textures, blocks, baseX, 0, 0, colH, rnd, colOuter);
  const topR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, colH, rnd, colOuter);
  const top = Math.max(topL, topR);

  // 中间两根短柱, 将大空间切分为三列独立空间(独立矮柱, 顶部自由)
  const gap = wPx - 2 * PW;
  const m1 = PW + Math.round(gap * 0.33 / 16) * 16;
  const m2 = PW + Math.round(gap * 0.66 / 16) * 16;
  const hasMid = m2 > m1 + PW;
  if (hasMid) {
    buildColumn(world, textures, blocks, baseX, m1, 0, midColH, rnd, colInner);
    buildColumn(world, textures, blocks, baseX, m2, 0, midColH, rnd, colInner);
  }

  // 主横梁: 整根单刚体, 贯通左右主柱真实柱顶, 锁定整个顶部
  buildLintel(world, textures, blocks, baseX, 0, wPx, top, rnd, roof);

  // 战略性填充墙: 在左右主柱内侧到中柱之间, 从地面铺到主柱高度的 60%,
  // 分隔出左/中/右三列独立的下层空间, 上方保持通高开放.
  const colWallH = Math.round(colH * 0.6);
  if (hasMid) {
    if (m1 - PW >= 32) {
      buildFill(world, textures, blocks, baseX, PW, m1, 0, colWallH, rnd, wall);
    }
    if (wPx - PW - (m2 + PW) >= 32) {
      buildFill(world, textures, blocks, baseX, m2 + PW, wPx - PW, 0, colWallH, rnd, wall);
    }
  } else {
    // 无中柱时, 在左右两侧各铺一段(占满柱间的 45%)
    if (wPx - 4 * PW >= 32) {
      const seg = Math.round((wPx - 4 * PW) * 0.45);
      buildFill(world, textures, blocks, baseX, PW, PW + seg, 0, colWallH, rnd, wall);
      buildFill(world, textures, blocks, baseX, wPx - PW - seg, wPx - PW, 0, colWallH, rnd, wall);
    }
  }

  // 屋顶架在主横梁顶面
  buildRoof(world, textures, blocks, baseX, wPx, top + lintelH, rnd, 0, roof);
}

/* ── 多层蜂巢救援楼 ──
 * 随机生成收窄、扩展或等宽楼层, 楼层随机直接连接或由块状支撑和独立楼板分隔。
 */
function addStorySupport(world, textures, blocks, xPx, bottomY, topY, rnd, material = 'stone') {
  const height = topY - bottomY;
  if (height <= 0) return;

  buildColumn(world, textures, blocks, 0, xPx - PW / 2, bottomY, height, rnd, material);
}

function moduleRoomTower(world, textures, blocks, baseX, rnd) {
  const roomRows = 3;
  const roomW = 64;
  const roomH = 48;
  const wallW = BLOCK_TYPES.brick.w;
  const floorH = BLOCK_TYPES.stoneS.h;
  const profile = Math.floor(rnd() * 3);
  let roomCounts;
  if (profile === 0) {
    const bottomRooms = 4 + Math.floor(rnd() * 2);
    const middleRooms = Math.max(2, bottomRooms - 1 - Math.floor(rnd() * 2));
    roomCounts = [
      bottomRooms,
      middleRooms,
      Math.max(1, middleRooms - 1 - Math.floor(rnd() * 2)),
    ];
  } else if (profile === 1) {
    const topRooms = 4 + Math.floor(rnd() * 2);
    const middleRooms = Math.max(2, topRooms - 1 - Math.floor(rnd() * 2));
    roomCounts = [
      Math.max(1, middleRooms - 1 - Math.floor(rnd() * 2)),
      middleRooms,
      topRooms,
    ];
  } else {
    const roomCount = 3 + Math.floor(rnd() * 2);
    roomCounts = [roomCount, roomCount, roomCount];
  }
  const storyGap = rnd() < 0.5 ? 20 : 0;
  const storyStep = roomH + floorH + storyGap;
  const storyWidths = roomCounts.map((roomCols) => roomCols * roomW + (roomCols + 1) * wallW);
  const buildingW = Math.max(...storyWidths);
  baseX = Math.round((VIEW_W - buildingW) / 2);

  for (let row = 0; row < roomRows; row++) {
    const roomCols = roomCounts[row];
    const storyW = storyWidths[row];
    const levelY = row * storyStep;
    const storyBaseX = baseX + (buildingW - storyW) / 2;
    const wallXs = Array.from({ length: roomCols + 1 }, (_, i) => i * (roomW + wallW));

    if (row > 0) {
      const metalSupportIndex = Math.floor(wallXs.length / 2);
      const previousLevelY = (row - 1) * storyStep;
      const previousBaseX = baseX + (buildingW - storyWidths[row - 1]) / 2;
      const previousRight = previousBaseX + storyWidths[row - 1];
      const supportTopY = levelY - floorH;
      if (storyGap > 0) {
        for (let supportIndex = 0; supportIndex < wallXs.length; supportIndex++) {
          const xRel = wallXs[supportIndex];
          const supportX = storyBaseX + xRel + wallW / 2;
          const outsidePreviousFloor = supportX < previousBaseX || supportX > previousRight;
          const supportBottomY = outsidePreviousFloor
            ? 0
            : previousLevelY + roomH + floorH;
          const material = row === 1 && supportIndex === metalSupportIndex ? 'metal' : 'stone';
          addStorySupport(world, textures, blocks, supportX, supportBottomY, supportTopY, rnd, material);
        }

        for (let col = 0; col < roomCols; col++) {
          const material = row === 1 && col === Math.floor(roomCols / 2) ? 'metal' : 'stone';
          buildLintel(
            world,
            textures,
            blocks,
            storyBaseX,
            wallXs[col],
            wallXs[col + 1],
            supportTopY,
            rnd,
            material
          );
        }
        buildLintel(
          world,
          textures,
          blocks,
          storyBaseX,
          wallXs[roomCols],
          wallXs[roomCols] + wallW,
          supportTopY,
          rnd,
          'stone'
        );
      } else if (storyWidths[row] > storyWidths[row - 1]) {
        const overhang = (storyWidths[row] - storyWidths[row - 1]) / 2;
        const leftSupportX = storyBaseX + wallW / 2;
        const rightSupportX = storyBaseX + storyW - wallW / 2;
        const supportMaterial = row === 1 ? 'metal' : 'stone';
        addStorySupport(world, textures, blocks, leftSupportX, 0, supportTopY, rnd, supportMaterial);
        addStorySupport(world, textures, blocks, rightSupportX, 0, supportTopY, rnd, 'stone');
        buildLintel(world, textures, blocks, storyBaseX, 0, overhang, supportTopY, rnd, supportMaterial);
        buildLintel(
          world,
          textures,
          blocks,
          storyBaseX,
          storyW - overhang,
          storyW,
          supportTopY,
          rnd,
          'stone'
        );
      }
    }

    // Keep one steel support wall on the middle story and use timber for the others.
    const storyWallMat = row === 1 ? 'wood' : ['stone', 'wood', 'glass'][row % 3];
    for (let wallIndex = 0; wallIndex < wallXs.length; wallIndex++) {
      const xRel = wallXs[wallIndex];
      const wallMaterial = row === 1 && wallIndex === Math.floor(wallXs.length / 2)
        ? 'metal'
        : storyWallMat;
      addWall(world, textures, blocks, {
        baseX: storyBaseX,
        xRel,
        yPx: levelY,
        cols: wallW / BLOCK_TYPES.brick.w,
        rows: roomH / BLOCK_TYPES.brick.h,
      }, rnd, wallMaterial);
    }

    for (let col = 0; col < roomCols; col++) {
      const floorMaterial = row === 1 && col === Math.floor(roomCols / 2)
        ? 'metal'
        : row === roomRows - 1 ? 'stone' : 'wood';
      buildLintel(
        world,
        textures,
        blocks,
        storyBaseX,
        wallXs[col],
        wallXs[col + 1],
        levelY + roomH,
        rnd,
        floorMaterial
      );
    }
    buildLintel(
      world,
      textures,
      blocks,
      storyBaseX,
      wallXs[roomCols],
      wallXs[roomCols] + wallW,
      levelY + roomH,
      rnd,
      row === roomRows - 1 ? 'stone' : 'wood'
    );
  }

  const roofY = (roomRows - 1) * storyStep + roomH + floorH;
  const topBaseX = baseX + (buildingW - storyWidths[roomRows - 1]) / 2;
  buildRoof(world, textures, blocks, topBaseX, storyWidths[roomRows - 1], roofY, rnd, 0, 'metal');
}

/* 为建筑生成四种材质的组合分配, 将石头/木头/玻璃/金属分别作用于
 * 外主柱、内柱、填充墙、屋顶横梁, 保证组合中四种材质都出现。 */
function assignBuildingMaterials(rnd) {
  const keys = [...MATERIAL_KEYS];
  // 洗牌, 保证随机且四种材质都被使用
  for (let i = keys.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = keys[i];
    keys[i] = keys[j];
    keys[j] = tmp;
  }
  return {
    colOuter: keys[0], // 外主柱 / 承重柱
    colInner: keys[1], // 内柱 / 短柱
    wall:     keys[2], // 填充砖墙
    roof:     keys[3], // 屋顶与横梁
  };
}

/* ── 单幢建筑生成 ──
 * 随机选择一个结构模块, 只生成一幢建筑
 */
function buildBuilding(world, textures, blocks, baseX, wPx, rnd, moduleType, minHeightPx, mats) {
  switch (moduleType) {
    case 'rooms':
      moduleRoomTower(world, textures, blocks, baseX, rnd);
      break;
    case 'A':
      moduleAShape(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats);
      break;
    case 'X':
      moduleXShape(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats);
      break;
    case 'tower':
      moduleTower(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats);
      break;
    case 'doubleA':
      moduleDoubleA(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats);
      break;
    case 'arcade':
      moduleArcade(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats);
      break;
    case 'gatehouse':
      moduleGatehouse(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats);
      break;
    case 'cross':
      moduleCross(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats);
      break;
    default:
      moduleAShape(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats);
  }
}

export function findUnsupportedBlocks(world, blocks) {
  const blockBodies = new Set(blocks.map((block) => block.body));
  const grounded = new Set();
  const supports = new Map();

  for (let contact = world.getContactList(); contact; contact = contact.getNext()) {
    if (!contact.isTouching()) continue;

    const bodyA = contact.getFixtureA().getBody();
    const bodyB = contact.getFixtureB().getBody();
    const normalY = contact.getWorldManifold().normal.y;

    const addSupport = (upper, lower) => {
      if (lower.getType() === 'static') {
        grounded.add(upper);
      } else if (blockBodies.has(lower)) {
        if (!supports.has(lower)) supports.set(lower, []);
        supports.get(lower).push(upper);
      }
    };

    // The world-manifold normal points from fixture A toward fixture B.
    if (blockBodies.has(bodyA) && normalY < -0.5) addSupport(bodyA, bodyB);
    if (blockBodies.has(bodyB) && normalY > 0.5) addSupport(bodyB, bodyA);
  }

  const supported = new Set(grounded);
  const pending = [...grounded];
  while (pending.length > 0) {
    const lower = pending.pop();
    for (const upper of supports.get(lower) || []) {
      if (supported.has(upper)) continue;
      supported.add(upper);
      pending.push(upper);
    }
  }

  return blocks.filter((block) => !supported.has(block.body));
}

export function ensureUnsupportedBlocksFall(world, blocks) {
  const unsupported = findUnsupportedBlocks(world, blocks);

  for (const block of unsupported) {
    const body = block.body;
    const velocity = body.getLinearVelocity();
    if (!body.isAwake() || Math.abs(velocity.y) < 0.02) {
      body.setLinearVelocity(Vec2(velocity.x, Math.min(velocity.y, -0.5)));
    }
    body.setAwake(true);
  }

  return unsupported;
}

/* ────────────────  城市生成  ──────────────── */

export function generateCity(world, textures) {
  const maxRoomCols = 5;
  const roomW = 64;
  const wallW = BLOCK_TYPES.brick.w;
  const buildingW = maxRoomCols * roomW + (maxRoomCols + 1) * wallW;
  const baseX = Math.round((VIEW_W - buildingW) / 2);
  const maxSettleSteps = 180;
  const minSettleSteps = 30;
  const linTol = 0.02;
  const maxGenerationAttempts = 5;
  let blocks = [];
  let grounded = false;

  for (let attempt = 0; attempt < maxGenerationAttempts; attempt++) {
    blocks = [];
    buildBuilding(world, textures, blocks, baseX, buildingW, Math.random, 'rooms', VIEW_H * 0.75, null);

    // 用真实时间步推进模拟, 让刚体建立接触并达到静力平衡。
    // 沉降期间锁定旋转, 避免局部接触把整楼推倒。
    for (const b of blocks) {
      b.body.setFixedRotation(true);
      b.body.setAngularVelocity(0);
    }
    for (let i = 0; i < maxSettleSteps; i++) {
      world.step(1 / 60, 10, 10);
      if (i < minSettleSteps) continue;
      let moving = false;
      for (const b of blocks) {
        const v = b.body.getLinearVelocity();
        if (Math.abs(v.x) > linTol || Math.abs(v.y) > linTol) {
          moving = true;
          break;
        }
      }
      if (!moving) break;
    }

    grounded = findUnsupportedBlocks(world, blocks).length === 0;
    if (grounded) break;

    for (const b of blocks) world.destroyBody(b.body);
    blocks = [];
  }

  if (!grounded) {
    throw new Error(`Unable to generate a fully supported city after ${maxGenerationAttempts} attempts`);
  }

  // 承重墙、横梁和柱段运行时保持直立；其余构件可翻滚。
  for (const b of blocks) {
    b.body.setFixedRotation(
      b.shape === 'wall' || b.shape === 'beam' || b.support
    );
    b.body.setLinearVelocity(Vec2(0, 0));
    b.body.setAngularVelocity(0);
    b.body.setAwake(false);
  }

  return blocks;
}