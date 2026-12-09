import { Vec2, Box, Polygon, Circle } from 'planck';

export const PPM = 32;
export const VIEW_W = 480;
export const VIEW_H = 270;
export const VIEW_TOP = VIEW_H / PPM;
export const GROUND_Y = 0.5;
export const GROUND_SCREEN_Y = (VIEW_TOP - GROUND_Y) * PPM;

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

const PILLAR = {
  capitalLight: '#d4c8a0',
  capitalBase:  '#b8a878',
  shaftLight:   '#c4b890',
  shaftBase:    '#a89868',
  shaftShadow:  '#806e48',
  baseLight:    '#b8a878',
  baseDark:     '#806e48',
  outline:      '#3a2e1a',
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
  // 柱子 — 竖向支撑构件, 更细长规格: 短(28) / 中(48) / 长(72) / 特长(96)
  pillarS:    { w: 4,  h: 28, density: 1.3,  friction: 0.75, shape: 'pillar' },
  pillar:     { w: 4,  h: 48, density: 1.3,  friction: 0.75, shape: 'pillar' },
  pillarTall: { w: 4,  h: 72, density: 1.3,  friction: 0.75, shape: 'pillar' },
  pillarHuge: { w: 4,  h: 96, density: 1.3,  friction: 0.75, shape: 'pillar' },
  // 半圆拱形 — 可作圆拱屋顶或装饰, 提升建筑形状多样性
  halfRound:  { w: 32, h: 16, density: 1.1,  friction: 0.7,  shape: 'halfRound' },
};

/* ── 材质系统 (参考愤怒的小鸟) ──
 * 木头/石头/玻璃/金属, 各有不同密度、摩擦力、恢复系数。
 * 石头重且硬, 木头中等, 玻璃轻易碎, 金属最重最难破坏。
 */
export const MATERIALS = {
  stone: { density: 1.35, friction: 0.78, restitution: 0.02, color: '#c5d0e2', name: '石头' },
  wood:  { density: 0.52, friction: 0.58, restitution: 0.05, color: '#d4a373', name: '木头' },
  glass: { density: 0.30, friction: 0.10, restitution: 0.25, color: '#bfe3f0', name: '玻璃' },
  metal: { density: 1.90, friction: 0.42, restitution: 0.03, color: '#b0b8c0', name: '金属' },
};
export const MATERIAL_KEYS = ['stone', 'wood', 'glass', 'metal'];

/* ── 材质纹理颜色 ── */
const MAT_TEX = {
  stone: { light: '#c5d0e2', base: '#8892a0', shadow: '#5a6b7c', dark: '#3d4a5e', outline: '#1e2730' },
  wood:  { light: '#e3c9a5', base: '#c9a66b', shadow: '#9c743d', dark: '#6b4a22', outline: '#4a321a' },
  glass: { light: '#d8f0f5', base: '#a8d8ea', shadow: '#7fb8c8', dark: '#5a8ca0', outline: '#2a5a6a' },
  metal: { light: '#e0e4e8', base: '#9aa5af', shadow: '#6b7580', dark: '#4a545e', outline: '#2a3238' },
};

/* ── 各材质的碎片颜色 ── */
export const CHIP_COLORS = {
  stoneL:    ['#c5d0e2', '#8892a0', '#5a6b7c', '#3d4a5e'],
  stoneM:    ['#c5d0e2', '#8892a0', '#5a6b7c', '#3d4a5e'],
  stoneS:    ['#c5d0e2', '#8892a0', '#5a6b7c', '#3d4a5e'],
  brick:     ['#e87d6b', '#d06554', '#8a3a29', '#f0a588'],
  roofTri:   [ROOF.light, ROOF.base, ROOF.mid, ROOF.shadow],
  roofTriS:  [ROOF.light, ROOF.base, ROOF.mid, ROOF.shadow],
  pillarS:    [PILLAR.shaftLight, PILLAR.shaftBase, PILLAR.shaftShadow, PILLAR.capitalLight],
  pillar:     [PILLAR.shaftLight, PILLAR.shaftBase, PILLAR.shaftShadow, PILLAR.capitalLight],
  pillarTall:[PILLAR.shaftLight, PILLAR.shaftBase, PILLAR.shaftShadow, PILLAR.capitalLight],
  pillarHuge:[PILLAR.shaftLight, PILLAR.shaftBase, PILLAR.shaftShadow, PILLAR.capitalLight],
  halfRound: [ROOF.light, ROOF.base, ROOF.mid, ROOF.shadow],
};

const SEEDS = {
  stoneL: 11, stoneM: 23, stoneS: 37, brick: 51,
  roofTri: 71, roofTriS: 83, pillarS: 89, pillar: 97, pillarTall: 113, pillarHuge: 127, halfRound: 101,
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

  // 大块明暗斑块
  for (let i = 0; i < Math.ceil((w * h) / 90); i++) {
    const px = Math.floor(rnd() * w);
    const py = Math.floor(rnd() * h);
    const pw = 2 + Math.floor(rnd() * 4);
    const ph = 1 + Math.floor(rnd() * 3);
    g.globalAlpha = 0.22 + rnd() * 0.24;
    g.fillStyle = rnd() < 0.5 ? tc.shadow : tc.light;
    g.fillRect(px, py, pw, ph);
  }
  g.globalAlpha = 1;

  // 像素级颗粒
  for (let i = 0; i < w * h * 0.06; i++) {
    const px = Math.floor(rnd() * w);
    const py = Math.floor(rnd() * h);
    g.fillStyle = rnd() < 0.5 ? tc.shadow : tc.dark;
    g.globalAlpha = 0.3 + rnd() * 0.4;
    g.fillRect(px, py, 1, 1);
    g.globalAlpha = 1;
  }

  // 裂纹 (石头和金属更明显, 木头和玻璃较少)
  const crackChance = material === 'stone' || material === 'metal' ? 1 : 0.6;
  const cracks = rnd() < crackChance ? (2 + Math.floor(rnd() * 3)) : 0;
  for (let c = 0; c < cracks; c++) {
    let startAngle = rnd() * Math.PI * 2;
    let startDist = rnd() * Math.min(w, h) * 0.4;
    let cx = w / 2 + Math.cos(startAngle) * startDist;
    let cy = h / 2 + Math.sin(startAngle) * startDist;

    let length = Math.floor(Math.min(w, h) * (0.5 + rnd() * 0.5));
    for (let i = 0; i < length; i++) {
      cx = Math.max(1, Math.min(w - 2, Math.round(cx)));
      cy = Math.max(1, Math.min(h - 2, Math.round(cy)));

      g.fillStyle = tc.shadow;
      g.fillRect(cx, cy, 1, 1);

      if (rnd() < 0.25 && i > length * 0.3) {
        let branchLen = Math.floor((length - i) * (0.4 + rnd() * 0.4));
        let bcx = cx, bcy = cy;
        for (let j = 0; j < branchLen; j++) {
          bcx = Math.max(1, Math.min(w - 2, Math.round(bcx)));
          bcy = Math.max(1, Math.min(h - 2, Math.round(bcy)));
          g.fillStyle = tc.shadow;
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

  // 暗角
  for (let i = 0; i < w * h * 0.04; i++) {
    const px = Math.floor(rnd() * w);
    const py = Math.floor(rnd() * h);
    g.fillStyle = tc.dark;
    g.globalAlpha = 0.08 + rnd() * 0.12;
    g.fillRect(px, py, 1, 1);
    g.globalAlpha = 1;
  }

  // 水平纹理线
  g.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < h; y += 5 + rnd() * 4) {
    g.fillRect(0, y, w, 1);
  }

  // 高光边缘 + 外描边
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

/* ────────────────  柱子纹理  ──────────────── */

function makePillarTexture(w, h, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const rnd = mulberry32(seed);

  g.clearRect(0, 0, w, h);

  // 柱子分三段: 柱头(capital) → 柱身(shaft) → 柱础(base)
  const capitalH = Math.max(3, Math.round(h * 0.12));
  const baseH = Math.max(3, Math.round(h * 0.1));
  const shaftY0 = capitalH;
  const shaftY1 = h - baseH;

  // ── 柱头 ──
  // 柱头略宽, 有层次
  const capW = w;
  for (let py = 0; py < capitalH; py++) {
    const t = py / capitalH; // 0 顶 → 1 底
    for (let px = 0; px < w; px++) {
      const edge = px === 0 || px === w - 1;
      let color;
      if (py < 2)       color = PILLAR.capitalLight;
      else if (py === capitalH - 1) color = PILLAR.capitalBase;
      else              color = t < 0.5 ? PILLAR.capitalLight : PILLAR.capitalBase;
      if (edge) color = PILLAR.outline;
      g.fillStyle = color;
      g.fillRect(px, py, 1, 1);
    }
  }
  // 柱头装饰线
  g.fillStyle = PILLAR.shaftShadow;
  g.fillRect(0, capitalH - 2, w, 1);

  // ── 柱身 ──
  // 细柱子(w=6): 左1px高光, 右1px阴影, 中间2px基色
  // 粗柱子(w>=12): 左3px高光区, 右3px阴影区
  const lightMax = w <= 8 ? 1 : 2;
  const shadowMin = w - 1 - lightMax;
  for (let py = shaftY0; py < shaftY1; py++) {
    for (let px = 0; px < w; px++) {
      const edge = px === 0 || px === w - 1;
      const nearLeft = px <= lightMax;
      const nearRight = px >= shadowMin;

      let color;
      if (edge) color = PILLAR.outline;
      else if (nearLeft) color = PILLAR.shaftLight;
      else if (nearRight) color = PILLAR.shaftShadow;
      else color = PILLAR.shaftBase;

      g.fillStyle = color;
      g.fillRect(px, py, 1, 1);
    }
  }

  // 柱身竖纹(fluuting)
  const grooveX = Math.floor(w / 2);
  for (let py = shaftY0 + 2; py < shaftY1 - 2; py += 3) {
    g.fillStyle = PILLAR.shaftShadow;
    g.globalAlpha = 0.35;
    g.fillRect(grooveX, py, 1, 2);
    g.globalAlpha = 1;
  }

  // ── 柱础 ──
  for (let py = shaftY1; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const edge = px === 0 || px === w - 1;
      const t = (py - shaftY1) / baseH;
      let color;
      if (edge) color = PILLAR.outline;
      else if (t < 0.3) color = PILLAR.baseLight;
      else color = PILLAR.baseDark;
      g.fillStyle = color;
      g.fillRect(px, py, 1, 1);
    }
  }
  // 柱础顶线
  g.fillStyle = PILLAR.outline;
  g.fillRect(0, shaftY1, w, 1);

  // 外描边
  g.fillStyle = PILLAR.outline;
  g.fillRect(0, 0, w, 1);
  g.fillRect(0, h - 1, w, 1);
  g.fillRect(0, 0, 1, h);
  g.fillRect(w - 1, 0, 1, h);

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

  out.pillarS = [0, 1, 2].map((i) =>
    makePillarTexture(4, BLOCK_TYPES.pillarS.h, SEEDS.pillarS + i * 67)
  );

  out.pillar = [0, 1, 2].map((i) =>
    makePillarTexture(4, BLOCK_TYPES.pillar.h, SEEDS.pillar + i * 89)
  );

  out.pillarTall = [0, 1, 2].map((i) =>
    makePillarTexture(4, BLOCK_TYPES.pillarTall.h, SEEDS.pillarTall + i * 91)
  );

  out.pillarHuge = [0, 1, 2].map((i) =>
    makePillarTexture(4, BLOCK_TYPES.pillarHuge.h, SEEDS.pillarHuge + i * 93)
  );

  out.halfRound = [0, 1, 2].map((i) =>
    makeHalfRoundTexture(32, SEEDS.halfRound + i * 107)
  );

  // 将屋顶/立柱/半圆等几何纹理补全到每种材质分组中，
  // 避免按材质查找时回退到默认方块纹理导致构件贴图错位、看起来悬空
  for (const mat of MATERIAL_KEYS) {
    out[mat].roofTri = out.roofTri;
    out[mat].roofTriS = out.roofTriS;
    out[mat].pillarS = out.pillarS;
    out[mat].pillar = out.pillar;
    out[mat].pillarTall = out.pillarTall;
    out[mat].pillarHuge = out.pillarHuge;
    out[mat].halfRound = out.halfRound;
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
    deco: o.deco || null,
    flipX: o.flipX || false,
  });
}

/* ────────────────  建筑生成逻辑  ──────────────── */
/*
 * 单幢建筑 — 由多个独立空间模块组合而成:
 *   - 利用长(pillarTall 72) / 中(pillar 48) / 短(pillarS 28) 三种柱子
 *     搭建不同高度的独立空间
 *   - A形结构: 外侧高柱 + 中间矮柱 + 三角屋顶, 形成A字轮廓
 *   - X形结构: 宽窄交替的多层空间, 柱子在不同高度交错, 形成X视觉
 *   - 每个模块自下而上: 地面 → 立柱 → 柱间砖墙(可选) → 横梁/屋顶
 *   - 所有柱子垂直站立在地面或水平支撑面上, 保证静力平衡
 */

/* ── 柱子尺寸常量 ── */
const PW = 8; // 柱宽(像素): 比默认 4 更粗, 让高柱更稳, 不易在沉降中倒伏, 有助于保持 3/4 高度
const TALL_H = BLOCK_TYPES.pillarTall.h; // 72
const MID_H = BLOCK_TYPES.pillar.h; // 48
const SHORT_H = BLOCK_TYPES.pillarS.h; // 28
const HUGE_H = BLOCK_TYPES.pillarHuge.h; // 96

/* ── 屋顶生成 ── */
function buildRoof(world, textures, blocks, baseX, wPx, topY, rnd, style = 0, material = 'stone') {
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

/* ── 立柱生成 ──
 * 在 baseX+offset 处, 从 yBase 开始向上堆叠柱段, 总高 wallTop.
 * 用给定 segKey 决定柱子类型(长/中/短), 不够高时补一段短柱.
 */
function buildColumn(world, textures, blocks, baseX, xRel, yBase, wallTop, segKey, rnd, material = 'stone') {
  let remaining = wallTop;
  let y = yBase;
  const segs = [];

  while (remaining > 0) {
    // 当前段: 优先用 segKey, 若剩余高度不够则切换到更短的柱子
    let curKey = segKey;
    let curH = BLOCK_TYPES[curKey].h;
    if (curH > remaining) {
      if (remaining >= MID_H) { curKey = 'pillar'; curH = MID_H; }
      else if (remaining >= SHORT_H) { curKey = 'pillarS'; curH = SHORT_H; }
      else {
        // 剩余空间极小, 仍用最短柱段, 允许总高略超过 wallTop 以保证最小高度要求
        curKey = 'pillarS';
        curH = SHORT_H;
      }
    }

    segs.push({ key: curKey, h: curH, dy: y - yBase });
    y += curH;
    remaining = wallTop - (y - yBase);
  }

  // 物理修正: 所有柱段焊成一根单刚体, 而非逐段生成独立刚体。
  // 逐段堆叠时每段都是宽高比极端的细长刚体, 一旦被唤醒就会侧翻并连锁坍塌。
  addColumn(world, textures, blocks, {
    baseX,
    xRel,
    yPx: yBase,
    w: PW,
    h: y - yBase,
    segs,
  }, rnd, material);

  // 返回柱子的实际柱顶绝对坐标(可能因柱段固定长度而略高于 wallTop),
  // 供上层横梁/屋顶对齐到真实支撑面, 避免悬空或互相穿插。
  return y;
}

/* ── 单刚体填充墙 ──
 * 物理修正: 整片砖墙是一个动态刚体(单一 Box), 由 cols × rows 块砖的纹理
 * 平铺而成。逐块生成独立砖块时, 砖块之间必然存在接触, 求解器每帧为消除
 * 微小穿透都会横向推开相邻砖块, 薄墙因此缓慢蠕变膨胀, 最终把柱子推倒并
 * 连锁坍塌。焊成单刚体后墙内不再有任何接触, 结构从根上稳定。
 */
function addWall(world, textures, blocks, o, rnd, material = 'stone') {
  const t = BLOCK_TYPES.brick;
  const cols = o.cols;
  const rows = o.rows;
  const w = cols * t.w;
  const h = rows * t.h;
  const mat = MATERIALS[material] || MATERIALS.stone;
  const cx = (o.baseX + o.xRel + w / 2) / PPM;
  const cy = GROUND_Y + (o.yPx + h / 2) / PPM;

  const body = world.createBody({
    type: 'dynamic',
    position: new Vec2(cx, cy),
    linearDamping: 0.05,
    angularDamping: 0.35,
    // 与其它构件一致: 需唤醒参与沉降模拟, 沉降后统一休眠。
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
  const variants = matTextures.brick || matTextures.stoneM;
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

/* ── 砖墙填充 ──
 * 按 16×8 砖块尺寸把可用区域整片交给 addWall, 生成一根单刚体墙。
 */
function buildFill(world, textures, blocks, baseX, fillLeft, fillRight, yPx, hPx, rnd, material = 'stone') {
  const t = BLOCK_TYPES.brick;
  // 与两侧柱子留 1px 缝隙: 墙若紧贴柱侧面, 水平接触会把柱子横向推倒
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
 * 因此这里把整根横梁生成为一个刚体(单一 Box), 由两端柱子承托, 形成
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
 * 整根横梁是一个动态刚体, 底部与柱子顶面精确贴合, 由两端柱子承托。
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

/* ── 单刚体立柱 ──
 * 整根柱子是一个动态刚体(单一碰撞盒), 由若干柱段在视觉上拼接而成。
 * 若按柱段逐个生成独立刚体, 细长堆叠(宽高比可达 1:50)在自由模拟中
 * 几乎必然侧翻并连锁坍塌; 焊成单刚体后宽高比问题从结构上消除,
 * 只有整根柱子作为刚体运动。渲染时按 segs 逐段绘制各自纹理,
 * 视觉与原来逐段拼接完全一致。
 */
function addColumn(world, textures, blocks, o, rnd, material = 'stone') {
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
  const segs = o.segs.map((s) => {
    const variants = matTextures[s.key] || matTextures.pillarS || [null];
    return {
      key: s.key,
      h: s.h,
      dy: s.dy,
      tex: variants[Math.floor(rnd() * variants.length)],
    };
  });

  blocks.push({
    body,
    key: o.segs[0] ? o.segs[0].key : 'pillarS',
    w,
    h,
    shape: 'column',
    material,
    segs,
    tex: segs[0] ? segs[0].tex : null,
    deco: null,
    flipX: false,
  });
}

/* ── A形结构模块 ──
 * 外侧两根长柱(pillarTall 72) + 中间一组矮柱(pillarS 28),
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
  const outerTopL = buildColumn(world, textures, blocks, baseX, 0, 0, outerH, 'pillarTall', rnd, colOuter);
  // 右外柱
  const outerTopR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, outerH, 'pillarTall', rnd, colOuter);
  const outerTop = Math.max(outerTopL, outerTopR);

  // 中间矮柱: 1根, 居中, 对齐到砖宽倍数(独立矮柱, 顶部自由)
  const midSpace = wPx - 2 * PW;
  const midX = Math.round(midSpace / 2 / 16) * 16 + PW;
  buildColumn(world, textures, blocks, baseX, midX, 0, innerH, 'pillarS', rnd, colInner);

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
 * 下层宽(用中柱 pillar 48), 上层窄(用短柱 pillarS 28),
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
  const lowerTopL = buildColumn(world, textures, blocks, baseX, 0, 0, lowerH, 'pillar', rnd, colOuter);
  const lowerTopR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, lowerH, 'pillar', rnd, colOuter);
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
  const upperTopL = buildColumn(world, textures, blocks, baseX, upperLeft, floorY, upperH, 'pillarS', rnd, colInner);
  const upperTopR = buildColumn(world, textures, blocks, baseX, upperRight, floorY, upperH, 'pillarS', rnd, colInner);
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
 * 用长柱(pillarTall)做主承重, 中间分段填充独立空间:
 *   底层: 长柱到全高, 砖墙填充下半部分
 *   中层: 横梁分隔, 上半部分形成独立空间
 *   顶部: 三角屋顶
 */
function moduleTower(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  // 确保建筑总高度至少达到屏幕 3/4 (minHeightPx)
  const fullH = Math.max(TALL_H, minHeightPx);  // 主柱至少 202px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高

  // 左右长柱(承重柱用外层材质), 记录实际柱顶
  const topL = buildColumn(world, textures, blocks, baseX, 0, 0, fullH, 'pillarTall', rnd, colOuter);
  const topR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, fullH, 'pillarTall', rnd, colOuter);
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
  const lowerTopL = buildColumn(world, textures, blocks, baseX, 0, 0, lowerH, 'pillar', rnd, colOuter);
  const lowerTopR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, lowerH, 'pillar', rnd, colOuter);
  const lowerTop = Math.max(lowerTopL, lowerTopR);

  // 底层中间短柱(独立矮柱, 顶部自由)
  const midX = Math.round((wPx - PW) / 2 / 16) * 16;
  buildColumn(world, textures, blocks, baseX, midX, 0, upperShortH, 'pillarS', rnd, colInner);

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
  const uTopL = buildColumn(world, textures, blocks, baseX, uLeft, floorY, upperTallH, 'pillar', rnd, colOuter);
  const uTopR = buildColumn(world, textures, blocks, baseX, uRight, floorY, upperTallH, 'pillar', rnd, colOuter);
  const uTop = Math.max(uTopL, uTopR);

  // 上层中间短柱
  const uMidX = uLeft + Math.round((uRight - uLeft) / 2 / 16) * 16;
  if (uMidX > uLeft + PW && uMidX < uRight) {
    buildColumn(world, textures, blocks, baseX, uMidX, floorY, upperShortH, 'pillarS', rnd, colInner);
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
 * 一排等距细柱 + 贯通横梁 + 屋顶, 下方全留空形成长条通道(独立空间),
 * 两端砖墙封口形成两个小房间。柱子皆站在地面 y=0 上。
 */
function moduleArcade(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  const colH = Math.max(MID_H, minHeightPx); // 柱子至少 202px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高

  // 3~5 根柱子, 等距布置, 位置对齐到 16px 砖宽
  const nCols = 3 + Math.floor(rnd() * 3);
  const span = wPx - 2 * PW;
  const step = span / (nCols - 1);

  const colXs = [];
  let colTop = 0;
  for (let i = 0; i < nCols; i++) {
    const xRel = Math.round(i * step / 16) * 16;
    colXs.push(xRel);
    const t = buildColumn(world, textures, blocks, baseX, xRel, 0, colH, 'pillar', rnd, colOuter);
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
 * 左右两根特长柱撑起下层大门空间(独立通道), 上层在门梁顶面再建
 * 短柱+横梁+砖房+屋顶, 形成上层厅堂与两侧小室。全部柱子站在
 * 地面或下层横梁顶面上, 保证静力平衡。
 */
function moduleGatehouse(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  const gateH = Math.max(HUGE_H, minHeightPx * 0.6); // 下层立柱至少约 120px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高
  const upperH = Math.max(MID_H, minHeightPx * 0.3); // 上层立柱至少约 60px

  // 左右特长柱站在地面, 构成下层大门, 记录实际柱顶
  const gateTopL = buildColumn(world, textures, blocks, baseX, 0, 0, gateH, 'pillarHuge', rnd, colOuter);
  const gateTopR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, gateH, 'pillarHuge', rnd, colOuter);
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

  // 上层: 两端短柱站在下层门梁顶面, 中间留大厅空间, 记录实际柱顶
  const upTopL = buildColumn(world, textures, blocks, baseX, PW, upperTop, upperH, 'pillarS', rnd, colInner);
  const upTopR = buildColumn(world, textures, blocks, baseX, wPx - 2 * PW, upperTop, upperH, 'pillarS', rnd, colInner);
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
 * 左右主长柱 + 中间两根短柱, 将内部切分为左/中/右 三个独立垂直空间,
 * 贯通长梁锁定顶部, 屋顶压在主柱与横梁上。中间短柱顶面以下留空,
 * 形成中厅通高空间, 两侧由短柱+砖墙分隔出侧厅。
 */
function moduleCross(world, textures, blocks, baseX, wPx, rnd, minHeightPx, mats) {
  const { colOuter, colInner, wall, roof } = mats;
  const colH = Math.max(TALL_H, minHeightPx); // 主柱至少 202px
  const lintelH = BLOCK_TYPES.stoneS.h; // 12 实际石块横梁高
  const midColH = Math.max(SHORT_H, minHeightPx * 0.25); // 中柱至少约 50px

  // 左右主长柱站在地面, 记录实际柱顶
  const topL = buildColumn(world, textures, blocks, baseX, 0, 0, colH, 'pillarTall', rnd, colOuter);
  const topR = buildColumn(world, textures, blocks, baseX, wPx - PW, 0, colH, 'pillarTall', rnd, colOuter);
  const top = Math.max(topL, topR);

  // 中间两根短柱, 将大空间切分为三列独立空间(独立矮柱, 顶部自由)
  const gap = wPx - 2 * PW;
  const m1 = PW + Math.round(gap * 0.33 / 16) * 16;
  const m2 = PW + Math.round(gap * 0.66 / 16) * 16;
  const hasMid = m2 > m1 + PW;
  if (hasMid) {
    buildColumn(world, textures, blocks, baseX, m1, 0, midColH, 'pillarS', rnd, colInner);
    buildColumn(world, textures, blocks, baseX, m2, 0, midColH, 'pillarS', rnd, colInner);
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
 * 四列三层共十二间独立小室。薄玻璃隔墙承托楼板和偏重的顶层，
 * 上层轻微错位，让结构在受力后容易失衡，同时保留可辨认的房间轮廓。
 */
function moduleRoomTower(world, textures, blocks, baseX, rnd) {
  const roomCols = 4;
  const roomRows = 3;
  const roomW = 64;
  const roomH = 48;
  const wallW = BLOCK_TYPES.brick.w;
  const floorH = BLOCK_TYPES.stoneS.h;
  const buildingW = roomCols * roomW + (roomCols + 1) * wallW;
  const wallXs = Array.from({ length: roomCols + 1 }, (_, i) => i * (roomW + wallW));
  const storyOffsets = [0, 4, 8];

  for (let row = 0; row < roomRows; row++) {
    const levelY = row * (roomH + floorH);
    const offset = storyOffsets[row];
    const storyBaseX = baseX + offset;

    for (const xRel of wallXs) {
      addWall(world, textures, blocks, {
        baseX: storyBaseX,
        xRel,
        yPx: levelY,
        cols: wallW / BLOCK_TYPES.brick.w,
        rows: roomH / BLOCK_TYPES.brick.h,
      }, rnd, 'glass');
    }

    for (let col = 0; col < roomCols; col++) {
      buildLintel(
        world,
        textures,
        blocks,
        storyBaseX,
        wallXs[col],
        wallXs[col + 1],
        levelY + roomH,
        rnd,
        row === roomRows - 1 ? 'stone' : 'wood'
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

  const roofY = roomRows * (roomH + floorH);
  buildRoof(world, textures, blocks, baseX + storyOffsets[roomRows - 1], buildingW, roofY, rnd, 0, 'metal');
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

/* ────────────────  城市生成  ──────────────── */

export function generateCity(world, textures) {
  const blocks = [];
  const roomCols = 4;
  const roomW = 64;
  const wallW = BLOCK_TYPES.brick.w;
  const buildingW = roomCols * roomW + (roomCols + 1) * wallW;
  const baseX = Math.round((VIEW_W - buildingW) / 2);

  buildBuilding(world, textures, blocks, baseX, buildingW, Math.random, 'rooms', VIEW_H * 0.75, null);

  // 物理修正: 用真实时间步推进模拟, 让刚体建立接触、消除初始微小穿透并达到
  // 静力平衡。沉降期间临时锁定旋转(fixedRotation): 细长柱与薄砖墙在求解器
  // 微扰下会缓慢倾斜甚至侧翻, 锁定旋转后它们只能沿竖直方向微调, 不会倾倒。
  // 稳定后解锁旋转并统一休眠, 建筑保持精确几何形态; 玩法上依旧安全: 爆炸
  // 冲量与支撑被摧毁时的接触移除都会自动唤醒刚体, 使其正常坠落。
  const maxSettleSteps = 180;
  const minSettleSteps = 30;
  const linTol = 0.02;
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

  for (const b of blocks) {
    b.body.setFixedRotation(false);
    b.body.setLinearVelocity(Vec2(0, 0));
    b.body.setAngularVelocity(0);
    b.body.setAwake(false);
  }

  return blocks;
}