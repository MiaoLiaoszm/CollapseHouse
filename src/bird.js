import { PPM, VIEW_W, VIEW_H, VIEW_TOP, GROUND_Y } from './building.js';

/* ────────────────  小鸟  ────────────────
 * 黄色像素小鸟被困在建筑内部封闭空间中。
 * 爆破产生连通外部的缺口后，小鸟沿空白通道飞行逃出 → 通关。
 * 坠落建筑组件砸到小鸟 → 失败。
 */

const BIRD_R = 5; // 小鸟碰撞半径(像素)
export const BLOCK_HIT_SPEED_SQUARED = 0.5;
const GRID_DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/* 网格化空间分析：将画面分成格子，标记哪些格子被建筑方块占据。
 * 返回 grid[row][col] = true 表示该格子被占据。
 * 格子大小 cellPx 应 >= 最大方块尺寸，避免遗漏。
 */
function buildOccupancyGrid(blocks, cellPx) {
  const cols = Math.ceil(VIEW_W / cellPx);
  const rows = Math.ceil(VIEW_H / cellPx);
  const grid = new Array(rows);
  for (let r = 0; r < rows; r++) grid[r] = new Array(cols).fill(false);

  const groundScreenY = (VIEW_TOP - GROUND_Y) * PPM;
  const groundRow = Math.floor((groundScreenY - BIRD_R) / cellPx);
  for (let r = Math.max(0, groundRow); r < rows; r++) {
    grid[r].fill(true);
  }

  for (const b of blocks) {
    const p = b.body.getPosition();
    const cx = p.x * PPM;
    const cy = (VIEW_TOP - p.y) * PPM;
    const angle = b.body.getAngle();
    const w = b.w;
    const h = b.h;

    // 简化：用轴对齐包围盒标记占据格子(考虑旋转后包围盒扩大)
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    const bw = w * cos + h * sin;
    const bh = w * sin + h * cos;

    const x0 = Math.floor((cx - bw / 2) / cellPx);
    const x1 = Math.floor((cx + bw / 2) / cellPx);
    const y0 = Math.floor((cy - bh / 2) / cellPx);
    const y1 = Math.floor((cy + bh / 2) / cellPx);

    for (let r = y0; r <= y1; r++) {
      if (r < 0 || r >= rows) continue;
      for (let c = x0; c <= x1; c++) {
        if (c < 0 || c >= cols) continue;
        grid[r][c] = true;
      }
    }
  }
  return { grid, cols, rows, cellPx };
}

/* 检查指定点是否落入方块，可额外保留安全边距 */
function pointInBlocks(px, py, blocks, padding = 1) {
  for (const b of blocks) {
    const p = b.body.getPosition();
    const cx = p.x * PPM;
    const cy = (VIEW_TOP - p.y) * PPM;
    const angle = b.body.getAngle();

    // 将点变换到方块的本地坐标系
    const dx = px - cx;
    const dy = py - cy;
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;

    const hw = b.w / 2 + padding;
    const hh = b.h / 2 + padding;
    if (lx >= -hw && lx <= hw && ly >= -hh && ly <= hh) {
      return true;
    }
  }
  return false;
}

/* 从起始格子做 BFS 泛洪填充，找到所有连通的空白格子。
 * 外部空间定义为：到达画面边界(左/右/上)的格子。
 */
function floodFillFromOutside(grid, cols, rows) {
  const visited = new Array(rows);
  for (let r = 0; r < rows; r++) visited[r] = new Array(cols).fill(false);
  const queue = [];

  // 地面阻挡底部，只有顶部和左右边界属于外部空间
  for (let c = 0; c < cols; c++) {
    if (!grid[0][c]) { queue.push([0, c]); visited[0][c] = true; }
  }
  for (let r = 0; r < rows; r++) {
    if (!grid[r][0]) { queue.push([r, 0]); visited[r][0] = true; }
    if (!grid[r][cols - 1]) { queue.push([r, cols - 1]); visited[r][cols - 1] = true; }
  }

  const dirs = GRID_DIRECTIONS;
  let head = 0;
  while (head < queue.length) {
    const [r, c] = queue[head++];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (visited[nr][nc] || grid[nr][nc]) continue;
      visited[nr][nc] = true;
      queue.push([nr, nc]);
    }
  }
  return visited;
}

/* 返回建筑中各个封闭空间内可容纳指定半径对象的位置。 */
export function findEnclosedSpaces(blocks, padding = BIRD_R + 1) {
  const cellPx = 8;
  const { grid, cols, rows } = buildOccupancyGrid(blocks, cellPx);
  const exterior = floodFillFromOutside(grid, cols, rows);

  // 收集所有内部空白格子(非占据且非外部)
  const interior = [];
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (!grid[r][c] && !exterior[r][c]) {
        interior.push([r, c]);
      }
    }
  }

  if (interior.length === 0) return [];

  // 分别收集每个封闭空间中可容纳小鸟的位置
  const visited = new Array(rows);
  for (let r = 0; r < rows; r++) visited[r] = new Array(cols).fill(false);
  const regions = [];
  const dirs = GRID_DIRECTIONS;

  for (const [sr, sc] of interior) {
    if (visited[sr][sc]) continue;
    const region = [];
    const q = [[sr, sc]];
    visited[sr][sc] = true;
    let head = 0;
    while (head < q.length) {
      const [r, c] = q[head++];
      region.push([r, c]);
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (visited[nr][nc] || grid[nr][nc]) continue;
        if (exterior[nr][nc]) continue; // 不扩展到外部
        visited[nr][nc] = true;
        q.push([nr, nc]);
      }
    }
    const spots = [];
    for (const [r, c] of region) {
      const x = (c + 0.5) * cellPx;
      const y = (r + 0.5) * cellPx;
      if (!pointInBlocks(x, y, blocks, padding)) spots.push({ x, y });
    }
    if (spots.length > 0) regions.push(spots);
  }

  return regions;
}

/* 在建筑内部随机选择一个封闭空间，返回可容纳小鸟的位置或 null。 */
export function findEnclosedSpace(blocks) {
  const regions = findEnclosedSpaces(blocks);
  if (regions.length === 0) return null;
  const region = regions[Math.floor(Math.random() * regions.length)];
  return region[Math.floor(Math.random() * region.length)];
}

export class Bird {
  constructor(screenX, screenY) {
    this.x = screenX;
    this.y = screenY;
    this.vx = 0;
    this.vy = 0;
    this.alive = true;
    this.escaped = false;
    this.flying = false; // 开始飞行逃出
    this.flapPhase = 0;
    this.facing = 1; // 1=右, -1=左
    this.trail = []; // 飞行轨迹
    this.path = null; // BFS寻路路径(屏幕坐标数组)
    this.pathIndex = 0;
    this.pathTimer = 0;
  }

  get worldX() { return this.x / PPM; }
  get worldY() { return VIEW_TOP - this.y / PPM; }



  /* 检查小鸟是否被坠落方块砸到 */
  hitByBlock(block) {
    const p = block.body.getPosition();
    const bx = p.x * PPM;
    const by = (VIEW_TOP - p.y) * PPM;
    const angle = block.body.getAngle();

    const dx = this.x - bx;
    const dy = this.y - by;
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;

    const hw = block.w / 2;
    const hh = block.h / 2;
    // 圆-矩形碰撞：找到矩形上最近点
    const nx = Math.max(-hw, Math.min(hw, lx));
    const ny = Math.max(-hh, Math.min(hh, ly));
    const ddx = lx - nx;
    const ddy = ly - ny;
    return ddx * ddx + ddy * ddy <= BIRD_R * BIRD_R;
  }

  /* 检查是否被任何运动中的方块碰撞 */
  checkBlockCollisions(blocks) {
    if (!this.alive || this.escaped) return false;
    for (const b of blocks) {
      // 只检测有一定速度的方块(坠落的)
      const v = b.body.getLinearVelocity();
      const speed2 = v.x * v.x + v.y * v.y;
      if (speed2 < BLOCK_HIT_SPEED_SQUARED) continue; // 静止方块不伤害
      if (this.hitByBlock(b)) return true;
    }
    return false;
  }

  /* 检查是否被液体粒子淹没 */
  checkLiquidCollisions(liquid) {
    if (!this.alive || this.escaped) return false;
    for (const p of liquid) {
      const pos = p.body.getPosition();
      const lx = pos.x * PPM;
      const ly = (VIEW_TOP - pos.y) * PPM;
      const dx = this.x - lx;
      const dy = this.y - ly;
      const minDist = BIRD_R + (p.radius || 0);
      if (dx * dx + dy * dy <= minDist * minDist) return true;
    }
    return false;
  }

  /* BFS寻路：从当前位置到最近的画面边界(外部空间)
   * 返回屏幕坐标路径数组，或 null 表示无路可走
   */
  findEscapePath(blocks) {
    const cellPx = 6;
    const { grid, cols, rows } = buildOccupancyGrid(blocks, cellPx);

    const startC = Math.floor(this.x / cellPx);
    const startR = Math.floor(this.y / cellPx);
    if (startR < 0 || startR >= rows || startC < 0 || startC >= cols) return null;
    if (grid[startR][startC]) return null;

    // BFS
    const visited = new Array(rows);
    for (let r = 0; r < rows; r++) visited[r] = new Array(cols).fill(false);
    const parent = new Array(rows);
    for (let r = 0; r < rows; r++) parent[r] = new Array(cols).fill(null);

    const queue = [[startR, startC]];
    visited[startR][startC] = true;

    let goalR = -1, goalC = -1;
    const dirs = GRID_DIRECTIONS;

    let head = 0;
    while (head < queue.length) {
      const [r, c] = queue[head++];
      // 到达顶部或左右边界 = 外部空间；底部由地面封闭
      if (r === 0 || c === 0 || c === cols - 1) {
        goalR = r;
        goalC = c;
        break;
      }
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (visited[nr][nc] || grid[nr][nc]) continue;
        visited[nr][nc] = true;
        parent[nr][nc] = [r, c];
        queue.push([nr, nc]);
      }
    }

    if (goalR === -1) return null; // 无路可走，仍在封闭空间

    // 回溯路径
    const path = [];
    let cur = [goalR, goalC];
    while (cur) {
      path.push({
        x: (cur[1] + 0.5) * cellPx,
        y: (cur[0] + 0.5) * cellPx,
      });
      cur = parent[cur[0]][cur[1]];
    }
    path.reverse();
    return path;
  }

  /* 尝试开始逃出飞行 */
  tryEscape(blocks) {
    if (!this.alive || this.escaped || this.flying) return;
    const path = this.findEscapePath(blocks);
    if (path && path.length > 1) {
      this.path = path;
      this.pathIndex = 1; // 跳过起点
      this.flying = true;
    }
  }

  /* 更新小鸟状态 */
  update(dt, blocks) {
    if (!this.alive || this.escaped) return;

    if (this.flying && this.path) {
      // 沿路径飞行
      this.pathTimer += dt;
      if (this.pathTimer > 0.08) {
        this.pathTimer = 0;
        this.pathIndex = Math.min(this.pathIndex + 1, this.path.length - 1);
      }

      const target = this.path[Math.min(this.pathIndex, this.path.length - 1)];
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 2) {
        this.pathIndex++;
        if (this.pathIndex >= this.path.length) {
          // 到达边界，逃出成功
          this.escaped = true;
          this.flying = false;
          return;
        }
      }

      const speed = 80; // 像素/秒
      if (dist > 0) {
        this.vx = (dx / dist) * speed;
        this.vy = (dy / dist) * speed;
        this.facing = this.vx >= 0 ? 1 : -1;
      }
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // 翅膀拍动
      this.flapPhase += dt * 18;

      // 轨迹
      this.trail.push({ x: this.x, y: this.y, life: 0.5 });
      if (this.trail.length > 12) this.trail.shift();
    } else if (!this.flying) {
      // 困在空间内：轻微浮动(呼吸感)
      this.flapPhase += dt * 6;
      const bob = Math.sin(this.flapPhase) * 1.5;
      this.y += bob * dt;
      // 检查是否可以逃出(每次爆破后 main.js 会调用 tryEscape)
    }

    // 更新轨迹
    for (const t of this.trail) t.life -= dt;
    this.trail = this.trail.filter((t) => t.life > 0);
  }

  /* 绘制小鸟 */
  draw(g) {
    if (!this.alive && !this.escaped) return;

    // 绘制飞行轨迹
    for (const t of this.trail) {
      const a = t.life / 0.5;
      g.globalAlpha = a * 0.3;
      g.fillStyle = '#ffe08a';
      g.fillRect(Math.round(t.x), Math.round(t.y), 1, 1);
    }
    g.globalAlpha = 1;

    if (this.escaped) return; // 已飞出，不绘制

    const x = Math.round(this.x);
    const y = Math.round(this.y);
    const f = this.facing;

    // 翅膀拍动动画
    const flap = Math.sin(this.flapPhase) > 0;

    // 像素小鸟 — 5x5 像素核心 + 翅膀
    // 身体(黄色)
    const body = '#ffd84a';
    const bodyDark = '#e8b820';
    const beak = '#ff8c42';
    const eye = '#1a1a2a';
    const wing = flap ? '#f0c830' : '#d4a818';

    // 身体主体 5x4
    g.fillStyle = body;
    g.fillRect(x - 2, y - 2, 5, 4);
    // 底部暗边
    g.fillStyle = bodyDark;
    g.fillRect(x - 2, y + 1, 5, 1);

    // 翅膀
    g.fillStyle = wing;
    if (flap) {
      // 翅膀向上展开
      g.fillRect(x - 1, y - 4, 3, 2);
      g.fillRect(x, y - 5, 1, 1);
    } else {
      // 翅膀收拢
      g.fillRect(x - 1, y - 1, 3, 2);
    }

    // 喙
    g.fillStyle = beak;
    if (f > 0) {
      g.fillRect(x + 3, y - 1, 2, 2);
    } else {
      g.fillRect(x - 4, y - 1, 2, 2);
    }

    // 眼睛
    g.fillStyle = eye;
    if (f > 0) {
      g.fillRect(x + 1, y - 1, 1, 1);
    } else {
      g.fillRect(x - 2, y - 1, 1, 1);
    }

    // 头顶高光
    g.fillStyle = '#fff0a0';
    g.fillRect(x - 1, y - 2, 1, 1);
  }
}

export { BIRD_R };
