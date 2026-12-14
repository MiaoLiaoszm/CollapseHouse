import { contours as createContours } from 'd3-contour';
import { PPM, VIEW_W, VIEW_H, VIEW_TOP, GROUND_SCREEN_Y } from './building.js';

const LIQUID_GRID_STEP = 2;
const LIQUID_GRID_WIDTH = Math.ceil(VIEW_W / LIQUID_GRID_STEP) + 1;
const LIQUID_GRID_HEIGHT = Math.ceil(VIEW_H / LIQUID_GRID_STEP) + 1;
const LIQUID_INFLUENCE_RADIUS = 4.2;
const LIQUID_THRESHOLD = 0.42;

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.liquidCanvas = document.createElement('canvas');
    this.liquidCanvas.width = VIEW_W;
    this.liquidCanvas.height = VIEW_H;
    this.liquidCtx = this.liquidCanvas.getContext('2d');
    this.liquidContours = createContours()
      .size([LIQUID_GRID_WIDTH, LIQUID_GRID_HEIGHT])
      .thresholds([LIQUID_THRESHOLD]);
    this.elapsed = 0;
    this.hillFar = this.makeHill(0.9, 178, 22, 6, 0.016, 0.041);
    this.hillNear = this.makeHill(1.7, 208, 28, 8, 0.012, 0.03);
    this.skyline = this.makeSkyline();
    // 夜空星星 (固定位置)
    this.stars = this.makeStars(80);
    // 流星
    this.meteors = [];
    this.meteorTimer = 2 + Math.random() * 3;
  }

  makeHill(phase, baseY, amp, step, f1, f2) {
    const pts = [];
    for (let x = -8; x <= VIEW_W + 8; x += step) {
      const y =
        baseY -
        Math.sin(x * f1 + phase) * amp -
        Math.sin(x * f2 + phase * 2.3) * amp * 0.35;
      pts.push({ x, y: Math.round(y) });
    }
    return pts;
  }

  makeSkyline() {
    const list = [];
    let x = 8;
    let seed = 7;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    while (x < VIEW_W) {
      const w = 12 + Math.floor(rnd() * 22);
      const h = 12 + Math.floor(rnd() * 26);
      list.push({ x, w, h, y: GROUND_SCREEN_Y - 8 - h });
      x += w + 4 + Math.floor(rnd() * 10);
    }
    return list;
  }

  makeStars(count) {
    const stars = [];
    let seed = 42;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.floor(rnd() * VIEW_W),
        y: Math.floor(rnd() * 120),
        b: 0.3 + rnd() * 0.5,
        tw: rnd() * Math.PI * 2,
      });
    }
    return stars;
  }

  spawnMeteor() {
    this.meteors.push({
      x: Math.random() * VIEW_W * 0.7,
      y: Math.random() * 30,
      vx: 60 + Math.random() * 40,
      vy: 30 + Math.random() * 20,
      life: 0,
      maxLife: 0.8 + Math.random() * 0.5,
    });
  }

  update(dt) {
    this.elapsed += dt;

    // 流星生成与更新
    this.meteorTimer -= dt;
    if (this.meteorTimer <= 0) {
      this.spawnMeteor();
      this.meteorTimer = 3 + Math.random() * 5;
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life += dt;
      if (m.life > m.maxLife) this.meteors.splice(i, 1);
    }
  }

  draw(state) {
    const g = this.ctx;
    g.imageSmoothingEnabled = false;
    this.drawSky(g);
    this.drawStars(g);
    this.drawMeteors(g);
    this.drawSkyline(g);
    this.drawHill(g, this.hillFar, '#2a3a4a');
    this.drawHill(g, this.hillNear, '#1e2e36');
    this.drawGround(g);
    this.drawLiquid(g, state.liquid);
    this.drawBlocks(g, state.blocks);
  }

  drawLiquid(g, liquid) {
    if (liquid.length === 0) return;

    const mask = this.liquidCtx;
    const points = liquid.map((particle) => {
      const p = particle.body.getPosition();
      return {
        x: p.x * PPM,
        y: (VIEW_TOP - p.y) * PPM,
      };
    });
    const columns = new Map();
    for (const point of points) {
      const column = Math.floor(point.x / 6);
      if (!columns.has(column)) columns.set(column, []);
      columns.get(column).push(point);
    }
    for (const point of points) {
      const column = Math.floor(point.x / 6);
      let hasAbove = false;
      let hasBelow = false;
      for (let x = column - 1; x <= column + 1; x++) {
        for (const other of columns.get(x) || []) {
          if (Math.abs(other.x - point.x) > 5.5) continue;
          if (other.y < point.y - 0.5) hasAbove = true;
          if (other.y > point.y + 0.5) hasBelow = true;
        }
      }
      if (!hasAbove && hasBelow) {
        const phase = this.elapsed * 1.6 + point.x * 0.075;
        point.y += (Math.sin(phase) + 0.35 * Math.sin(phase * 0.63 + point.x * 0.03)) * 0.55;
      }
    }

    const values = new Float32Array(LIQUID_GRID_WIDTH * LIQUID_GRID_HEIGHT);
    const influenceRadiusSquared = LIQUID_INFLUENCE_RADIUS ** 2;
    for (const point of points) {
      const minX = Math.max(0, Math.floor((point.x - LIQUID_INFLUENCE_RADIUS) / LIQUID_GRID_STEP));
      const maxX = Math.min(LIQUID_GRID_WIDTH - 1, Math.ceil((point.x + LIQUID_INFLUENCE_RADIUS) / LIQUID_GRID_STEP));
      const minY = Math.max(0, Math.floor((point.y - LIQUID_INFLUENCE_RADIUS) / LIQUID_GRID_STEP));
      const maxY = Math.min(LIQUID_GRID_HEIGHT - 1, Math.ceil((point.y + LIQUID_INFLUENCE_RADIUS) / LIQUID_GRID_STEP));
      for (let y = minY; y <= maxY; y++) {
        const dy = y * LIQUID_GRID_STEP - point.y;
        for (let x = minX; x <= maxX; x++) {
          const dx = x * LIQUID_GRID_STEP - point.x;
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared > influenceRadiusSquared) continue;

          const falloff = 1 - distanceSquared / influenceRadiusSquared;
          values[y * LIQUID_GRID_WIDTH + x] += falloff * falloff;
        }
      }
    }

    mask.beginPath();
    for (const contour of this.liquidContours(values)) {
      for (const polygon of contour.coordinates) {
        for (const ring of polygon) {
          if (ring.length === 0) continue;
          mask.moveTo(ring[0][0] * LIQUID_GRID_STEP, ring[0][1] * LIQUID_GRID_STEP);
          for (let i = 1; i < ring.length; i++) {
            mask.lineTo(ring[i][0] * LIQUID_GRID_STEP, ring[i][1] * LIQUID_GRID_STEP);
          }
          mask.closePath();
        }
      }
    }
    mask.clearRect(0, 0, VIEW_W, VIEW_H);
    mask.fillStyle = '#fff';
    mask.fill('evenodd');
    mask.globalCompositeOperation = 'source-in';
    mask.fillStyle = '#00ff44';
    mask.fillRect(0, 0, VIEW_W, VIEW_H);
    mask.globalCompositeOperation = 'source-over';
    g.drawImage(this.liquidCanvas, 0, 0);
  }

  drawSky(g) {
    // 夜空渐变 — 从深邃藏蓝到暗紫地平线
    const grad = g.createLinearGradient(0, 0, 0, GROUND_SCREEN_Y);
    grad.addColorStop(0,    '#0a0e1a');
    grad.addColorStop(0.25, '#101830');
    grad.addColorStop(0.55, '#1c2a44');
    grad.addColorStop(0.8,  '#2e3856');
    grad.addColorStop(1,    '#3a3050');
    g.fillStyle = grad;
    g.fillRect(-10, -10, VIEW_W + 20, VIEW_H + 20);

    // 月亮位置 — 轻微浮动
    const t = performance.now() / 3000;
    const moonX = 380 + Math.sin(t % (Math.PI * 2)) * 3;
    const moonY = 45 + Math.cos(t % (Math.PI * 2)) * 2;

    // 月亮光晕 — 从外到内
    const glows = [
      { r: 48, color: 'rgba(200,220,255,0.05)' },
      { r: 36, color: 'rgba(210,225,255,0.09)' },
      { r: 28, color: 'rgba(220,230,255,0.14)' },
    ];
    for (const gl of glows) {
      g.fillStyle = gl.color;
      g.beginPath();
      g.arc(moonX, moonY, gl.r, 0, Math.PI * 2);
      g.fill();
    }

    // 月亮本体 — 像素风多层
    const moonLayers = [
      { r: 18, color: '#e8ecf4' },
      { r: 14, color: '#d0d8e8' },
      { r: 10, color: '#bcc8dc' },
    ];
    for (const ml of moonLayers) {
      g.fillStyle = ml.color;
      g.beginPath();
      g.arc(moonX, moonY, ml.r, 0, Math.PI * 2);
      g.fill();
    }

    // 月亮陨石坑细节
    g.fillStyle = 'rgba(140,152,172,0.6)';
    g.beginPath();
    g.arc(moonX - 5, moonY - 3, 2.5, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(moonX + 4, moonY + 2, 2, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(moonX + 1, moonY - 6, 1.5, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(moonX - 3, moonY + 5, 1.5, 0, Math.PI * 2);
    g.fill();

    // 地平线雾气
    const fogGrad = g.createLinearGradient(0, GROUND_SCREEN_Y - 40, 0, GROUND_SCREEN_Y);
    fogGrad.addColorStop(0, 'rgba(58,48,80,0)');
    fogGrad.addColorStop(1, 'rgba(58,48,80,0.4)');
    g.fillStyle = fogGrad;
    g.fillRect(0, GROUND_SCREEN_Y - 40, VIEW_W, 40);
  }

  drawStars(g) {
    const t = performance.now() / 1000;
    for (const s of this.stars) {
      const twinkle = 0.5 + Math.sin(t * 2 + s.tw) * 0.5;
      g.globalAlpha = s.b * twinkle * 0.8;
      g.fillStyle = '#ffffff';
      g.fillRect(s.x, s.y, 1, 1);
      // 部分亮星加十字光
      if (s.b > 0.65 && twinkle > 0.7) {
        g.globalAlpha = s.b * twinkle * 0.3;
        g.fillRect(s.x - 1, s.y, 3, 1);
        g.fillRect(s.x, s.y - 1, 1, 3);
      }
    }
    g.globalAlpha = 1;
  }

  drawMeteors(g) {
    for (const m of this.meteors) {
      const fade = 1 - m.life / m.maxLife;
      const tailLen = 12;
      const dx = m.vx;
      const dy = m.vy;
      const len = Math.sqrt(dx * dx + dy * dy);
      const ux = dx / len;
      const uy = dy / len;
      // 流星尾巴
      g.strokeStyle = `rgba(200,220,255,${fade * 0.6})`;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(Math.round(m.x), Math.round(m.y));
      g.lineTo(Math.round(m.x - ux * tailLen), Math.round(m.y - uy * tailLen));
      g.stroke();
      // 流星头部
      g.fillStyle = `rgba(255,255,255,${fade})`;
      g.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
    }
  }

  drawSkyline(g) {
    g.fillStyle = 'rgba(40,52,70,0.5)';
    for (const b of this.skyline) {
      g.fillRect(b.x, b.y, b.w, b.h + 10);
    }
    // 远处建筑窗户灯光
    g.fillStyle = 'rgba(255,200,100,0.35)';
    for (const b of this.skyline) {
      const wx = b.x + Math.floor(b.w / 3);
      const wy = b.y + Math.floor(b.h / 3);
      g.fillRect(wx, wy, 1, 1);
      g.fillRect(wx + 4, wy + 3, 1, 1);
    }
  }

  drawHill(g, pts, color) {
    // 山体填充
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(pts[0].x, VIEW_H);
    for (const p of pts) g.lineTo(p.x, p.y);
    g.lineTo(pts[pts.length - 1].x, VIEW_H);
    g.closePath();
    g.fill();

    // 山脊高光线
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) g.moveTo(pts[i].x, pts[i].y);
      else g.lineTo(pts[i].x, pts[i].y);
    }
    g.stroke();
  }

  drawGround(g) {
    const gy = GROUND_SCREEN_Y;

    // 草坪渐变层 — 从亮到暗
    g.fillStyle = '#6bb850';
    g.fillRect(-10, gy, VIEW_W + 20, 4);
    g.fillStyle = '#5fa844';
    g.fillRect(-10, gy + 4, VIEW_W + 20, 4);
    g.fillStyle = '#4a8a35';
    g.fillRect(-10, gy + 8, VIEW_W + 20, 3);

    // 泥土层
    g.fillStyle = '#7b5a3e';
    g.fillRect(-10, gy + 11, VIEW_W + 20, VIEW_H - gy - 11 + 10);
    // 泥土渐变
    const dirtGrad = g.createLinearGradient(0, gy + 11, 0, VIEW_H);
    dirtGrad.addColorStop(0, '#7b5a3e');
    dirtGrad.addColorStop(0.5, '#6a4a32');
    dirtGrad.addColorStop(1, '#5a3e26');
    g.fillStyle = dirtGrad;
    g.fillRect(-10, gy + 11, VIEW_W + 20, VIEW_H - gy - 11 + 10);

    // 草泥分界线
    g.fillStyle = '#5f452f';
    g.fillRect(-10, gy + 10, VIEW_W + 20, 1);

    // 草丛像素细节
    for (let i = 0; i < 180; i++) {
      const x = (i * 37 + 11) % VIEW_W;
      const y = gy + 1 + ((i * 17) % 9);
      const v = i % 5;
      if (v === 0)      g.fillStyle = '#8ae06a';
      else if (v === 1) g.fillStyle = '#74cf58';
      else if (v === 2) g.fillStyle = '#5fa844';
      else if (v === 3) g.fillStyle = '#3c7a2e';
      else              g.fillStyle = '#2e6a22';
      g.fillRect(x, y, 1 + (i % 2), 1);
    }

    // 小花点缀
    for (let i = 0; i < 12; i++) {
      const x = (i * 71 + 13) % VIEW_W;
      const y = gy + 2 + ((i * 23) % 6);
      g.fillStyle = i % 3 === 0 ? '#ffd76a' : (i % 3 === 1 ? '#ff9ec4' : '#ffffff');
      g.fillRect(x, y, 1, 1);
    }

    // 泥土中的石子和纹理
    for (let i = 0; i < 70; i++) {
      const x = (i * 53 + 7) % VIEW_W;
      const y = gy + 13 + ((i * 29) % (VIEW_H - gy - 13));
      const v = i % 4;
      if (v === 0)      g.fillStyle = '#9d7a5a';
      else if (v === 1) g.fillStyle = '#8d6a4a';
      else if (v === 2) g.fillStyle = '#684a32';
      else              g.fillStyle = '#5a3e26';
      g.fillRect(x, y, 1 + (i % 3), 1);
    }

    // 地面顶部高光
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(-10, gy, VIEW_W + 20, 1);
  }

  drawBlocks(g, blocks) {
    for (const b of blocks) {
      const p = b.body.getPosition();
      const sx = p.x * PPM;
      const sy = (VIEW_TOP - p.y) * PPM;
      const a = b.body.getAngle();
      g.save();
      g.translate(sx, sy);
      if (a !== 0) g.rotate(-a);
      if (b.plasticVertices && b.plasticVertices.length >= 3) {
        g.beginPath();
        g.moveTo(b.plasticVertices[0][0], -b.plasticVertices[0][1]);
        for (let i = 1; i < b.plasticVertices.length; i++) {
          g.lineTo(b.plasticVertices[i][0], -b.plasticVertices[i][1]);
        }
        g.closePath();
        g.clip();
      }

      if (b.shape === 'obstacle') {
        g.fillStyle = b.color;
        g.strokeStyle = b.outline;
        g.lineWidth = 1;
        g.beginPath();
        if (b.obstacleKind === 'circle') {
          g.arc(0, 0, b.radius, 0, Math.PI * 2);
        } else {
          g.moveTo(b.vertices[0][0], -b.vertices[0][1]);
          for (let i = 1; i < b.vertices.length; i++) {
            g.lineTo(b.vertices[i][0], -b.vertices[i][1]);
          }
          g.closePath();
        }
        g.fill();
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(-b.w * 0.2, -b.h * 0.2, 2, 1);
      } else if (b.shape === 'bomb') {
        // 炸弹：圆球体 + 导火线
        const defused = b.defused;
        g.fillStyle = defused ? '#3a3a3a' : '#2a2a2a';
        g.beginPath();
        g.arc(0, 0, b.radius, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#111';
        g.lineWidth = 1;
        g.stroke();
        // 导火线（失效后导火线变灰、火花熄灭）
        g.strokeStyle = defused ? '#555' : '#e63946';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, -b.radius);
        g.lineTo(0, -b.radius - 7);
        g.stroke();
        if (!defused) {
          g.fillStyle = '#ffb703';
          g.fillRect(-1, -b.radius - 8, 2, 2);
        }
      } else if (b.shape === 'triangle') {
        // 三角形纹理的质心位置与矩形不同
        // 纹理三角形: 底边在 y=h-1, 顶点在 y=0
        // 几何中心在距底边 h/3 处 → 纹理 y = h - h/3 = 2h/3
        // body position 在几何中心, 纹理 top-left y = -2h/3
        if (b.flipX) {
          g.scale(-1, 1);
        }
        g.drawImage(b.tex, -b.w / 2, -b.h * 2 / 3);
      } else if (b.shape === 'beam') {
        // 单刚体横梁: 按 tileW 平铺纹理, 铺满整根梁宽
        const tw = b.tileW || 16;
        const n = Math.max(1, Math.round(b.w / tw));
        const tileW = b.w / n;
        for (let i = 0; i < n; i++) {
          g.drawImage(b.tex, -b.w / 2 + i * tileW, -b.h / 2, tileW, b.h);
        }
      } else if (b.shape === 'wall') {
        // 单刚体填充墙: 按 16×8 砖块平铺纹理, 与逐块堆砌视觉一致
        const tw = b.tileW;
        const th = b.tileH;
        for (let r = 0; r < b.rows; r++) {
          for (let c = 0; c < b.cols; c++) {
            g.drawImage(
              b.tiles[r * b.cols + c],
              -b.w / 2 + c * tw,
              b.h / 2 - (r + 1) * th,
              tw,
              th
            );
          }
        }
      } else if (b.shape === 'placed') {
        for (let row = 0; row < b.rows; row++) {
          for (let column = 0; column < b.columns; column++) {
            g.drawImage(
              b.tex,
              -b.w / 2 + column * b.cellSize,
              -b.h / 2 + row * b.cellSize,
              b.cellSize,
              b.cellSize
            );
          }
        }
      } else {
        g.drawImage(b.tex, -b.w / 2, -b.h / 2);
      }

      if (b.deco === 'window') this.drawWindow(g, b.w, b.h);
      if (b.burnState === 'charred') {
        this.drawCharredBlock(g, b);
      } else if (b.burnState === 'burning') {
        this.drawFlames(g, b);
      }
      g.restore();
    }
  }

  drawCharredBlock(g, block) {
    g.fillStyle = '#0b0c0d';
    g.beginPath();

    if (block.shape === 'triangle') {
      g.moveTo(0, -block.h * 2 / 3);
      g.lineTo(-block.w / 2, block.h / 3);
      g.lineTo(block.w / 2, block.h / 3);
    } else if (block.shape === 'halfRound') {
      const radius = block.w / 2;
      g.moveTo(-radius, block.h / 2);
      g.lineTo(radius, block.h / 2);
      for (let i = 1; i < 8; i++) {
        const angle = Math.PI * i / 8;
        g.lineTo(
          radius * Math.cos(angle),
          block.h / 2 - radius * Math.sin(angle)
        );
      }
    } else if (block.shape === 'trapezoid') {
      const inset = block.w / 4;
      g.moveTo(-block.w / 2, block.h / 2);
      g.lineTo(block.w / 2, block.h / 2);
      g.lineTo(block.w / 2 - inset, -block.h / 2);
      g.lineTo(-block.w / 2 + inset, -block.h / 2);
    } else {
      g.fillRect(-block.w / 2, -block.h / 2, block.w, block.h);
      return;
    }

    g.closePath();
    g.fill();
  }

  drawFlames(g, block) {
    const count = Math.max(2, Math.min(8, Math.ceil(block.w / 9)));
    const baseY = -block.h / 2 + 1;
    const seed = block.burnSeed || 0;
    for (let i = 0; i < count; i++) {
      const phase = this.elapsed * 18 + i * 2.4 + seed;
      const x = -block.w / 2 + (i + 0.5) * block.w / count;
      const height = 5 + (Math.sin(phase) + 1) * 3.5;
      const sway = Math.sin(phase * 0.7) * 2;

      g.fillStyle = i % 2 === 0 ? '#ff5b1f' : '#ff8b27';
      g.beginPath();
      g.moveTo(x - 2, baseY);
      g.lineTo(x + sway - 1, baseY - height * 0.55);
      g.lineTo(x + sway, baseY - height);
      g.lineTo(x + 2, baseY - height * 0.45);
      g.lineTo(x + 3, baseY);
      g.closePath();
      g.fill();

      g.fillStyle = '#ffd45a';
      g.fillRect(Math.round(x), Math.round(baseY - height * 0.35), 1, 3);
    }
  }

  drawWindow(g, w, h) {
    const x0 = -w / 2;
    const y0 = -h / 2;
    const wx = Math.max(2, Math.round(w * 0.24));
    const wy = Math.max(2, Math.round(h * 0.2));
    const ww = w - wx * 2;
    const wh = h - wy * 2;
    if (ww < 4 || wh < 4) return;

    g.fillStyle = '#202a3d';
    g.fillRect(x0 + wx - 1, y0 + wy - 1, ww + 2, wh + 2);
    g.fillStyle = '#31405c';
    g.fillRect(x0 + wx, y0 + wy, ww, wh);
    g.fillStyle = '#6f93bd';
    g.fillRect(x0 + wx, y0 + wy, ww, Math.max(1, Math.floor(wh / 3)));
    g.fillStyle = '#1a2233';
    g.fillRect(x0 + wx + Math.floor(ww / 2), y0 + wy, 1, wh);
    g.fillRect(x0 + wx, y0 + wy + Math.floor(wh / 2), ww, 1);
    g.fillStyle = 'rgba(220,235,250,0.35)';
    g.fillRect(x0 + wx, y0 + wy, ww, 1);
  }
}