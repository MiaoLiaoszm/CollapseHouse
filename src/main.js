import { World, Vec2, Box } from 'planck';
import {
  PPM,
  VIEW_W,
  VIEW_H,
  VIEW_TOP,
  GROUND_Y,
  createTextures,
  generateCity,
  ensureUnsupportedBlocksFall,
  deformMetalBlock,
  hasReachedMetalDeformationLimit,
  MATERIALS,
  getBlastProps,
} from './building.js';
import { Renderer } from './render.js';
import { Particles } from './particles.js';
import { Bird, BLOCK_HIT_SPEED_SQUARED, findEnclosedSpaces } from './bird.js';
import { createRoomObstacles, OBSTACLE_CLEARANCE } from './obstacles.js';
import { createRoomLiquid } from './liquid.js';
import { createRoomBombs, getExplosionImpulse } from './bomb.js';
import { sound } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const scoreEl = document.getElementById('score');
const statusEl = document.getElementById('status');
const BUILD_STRUCTURES = {
  horizontal: { rows: 1, columns: 4, label: '1×4 横' },
  vertical: { rows: 4, columns: 1, label: '1×4 竖' },
  square: { rows: 2, columns: 2, label: '2×2' },
};

const state = {
  blocks: [],
  liquid: [],
  bombs: [],
  blockByBody: new Map(),
  liquidBodies: new Set(),
  liquidMetalContacts: new Set(),
  structuralMetalLoads: new Map(),
  bombByBody: new Map(),
  level: 1,
  score: 0,
  shake: 0,
  mouse: null,
  bird: null,
  gameStatus: 'playing', // 'playing' | 'won' | 'lost'
  statusMsg: '',
  winFlash: 0,
  loseFlash: 0,
  supportCheckPending: false,
  escapeCheckPending: false,
  escapeCheckTimer: 0,
  emberSpawnTimer: 2 + Math.random() * 4,  selectedMaterial: 'wood',
  selectedStructure: null,
  toolbarCollapsed: false,
};

let world;
let textures;
let renderer;
let particles;

function recordMetalStructuralLoad(block, otherBlock, contact, impulse, forceSign) {
  if (!otherBlock || !MATERIALS[otherBlock.material]) return;

  const worldManifold = contact.getWorldManifold(null);
  if (!worldManifold) return;
  const pointCount = contact.getManifold().pointCount;
  const normalImpulses = impulse && impulse.normalImpulses ? impulse.normalImpulses : [];
  const centerY = block.body.getWorldCenter().y;
  let loadX = 0;
  let loadY = 0;

  for (let i = 0; i < pointCount; i++) {
    const point = worldManifold.points[i];
    const magnitude = normalImpulses[i] || 0;
    if (!point || point.y <= centerY || magnitude <= 0) continue;

    const forceY = worldManifold.normal.y * forceSign * magnitude;
    if (forceY >= 0) continue;
    loadX += worldManifold.normal.x * forceSign * magnitude;
    loadY += forceY;
  }

  if (loadX === 0 && loadY === 0) return;
  const previous = state.structuralMetalLoads.get(block);
  state.structuralMetalLoads.set(block, {
    x: (previous ? previous.x : 0) + loadX,
    y: (previous ? previous.y : 0) + loadY,
  });
}

function setupWorld() {
  world = new World(new Vec2(0, -9.8));

  const ground = world.createBody({
    type: 'static',
    position: new Vec2(VIEW_W / PPM / 2, GROUND_Y - 0.5),
  });
  ground.createFixture({ shape: Box(8.5, 0.5), friction: 0.9 });

  const wallLeft = world.createBody({
    type: 'static',
    position: new Vec2(-0.35, 5.5),
  });
  wallLeft.createFixture({ shape: Box(0.2, 5.5), friction: 0.5 });

  const wallRight = world.createBody({
    type: 'static',
    position: new Vec2(VIEW_W / PPM + 0.35, 5.5),
  });
  wallRight.createFixture({ shape: Box(0.2, 5.5), friction: 0.5 });

  // 物理接触后解算：方块间碰撞音
  world.on('post-solve', (contact, impulse) => {
    const normalImpulse = impulse && impulse.normalImpulses
      ? impulse.normalImpulses[0]
      : 0;
    const bA = contact.getFixtureA().getBody();
    const bB = contact.getFixtureB().getBody();
    const bombA = state.bombByBody.get(bA);
    const bombB = state.bombByBody.get(bB);
    const bomb = bombA || bombB;
    if (bomb && !bomb.exploded && !bomb.defused) {
      const otherBody = bombA ? bB : bA;
      // 绿色液体接触炸弹 → 炸弹失效（不爆炸，散发白雾后消失）
      if (state.liquidBodies.has(otherBody)) {
        bomb.defused = true;
        world.queueUpdate(() => defuseBomb(bomb));
        return;
      }
      const otherBlock = state.blockByBody.get(otherBody);
      if (otherBlock && otherBlock.shape !== 'bomb') {
        const velocity = otherBlock.body.getLinearVelocity();
        const speedSquared = velocity.x * velocity.x + velocity.y * velocity.y;
        if (speedSquared >= BLOCK_HIT_SPEED_SQUARED) {
          bomb.exploded = true;
          world.queueUpdate(() => explodeBomb(bomb));
        }
      }
    }

    const blockA = state.blockByBody.get(bA);
    const blockB = state.blockByBody.get(bB);
    if (blockA && blockA.material === 'metal') {
      if (state.liquidBodies.has(bB)) state.liquidMetalContacts.add(blockA);
      recordMetalStructuralLoad(blockA, blockB, contact, impulse, -1);
    }
    if (blockB && blockB.material === 'metal') {
      if (state.liquidBodies.has(bA)) state.liquidMetalContacts.add(blockB);
      recordMetalStructuralLoad(blockB, blockA, contact, impulse, 1);
    }

    if (normalImpulse < 0.4) return;

    const isBlockA = state.blockByBody.has(bA);
    const isBlockB = state.blockByBody.has(bB);
    if (isBlockA || isBlockB) {
      state.supportCheckPending = true;
    }
  });
}

function rebuild() {
  state.liquidMetalContacts.clear();
  state.structuralMetalLoads.clear();
  for (const b of state.blocks) world.destroyBody(b.body);
  for (const particle of state.liquid) world.destroyBody(particle.body);
  state.blocks = [];
  state.liquid = [];
  state.supportCheckPending = false;
  state.escapeCheckPending = false;
  state.escapeCheckTimer = 0;
  state.score = 0;
  state.shake = 0;
  particles.flash = 0;
  particles.chips.length = 0;
  particles.dust.length = 0;
  particles.rings.length = 0;
  particles.smoke.length = 0;
  particles.embers.length = 0;
  state.emberSpawnTimer = 2 + Math.random() * 4;
  state.blocks = generateCity(world, textures);
  state.gameStatus = 'playing';
  state.statusMsg = '';
  state.winFlash = 0;
  state.loseFlash = 0;

  const rooms = findEnclosedSpaces(state.blocks, OBSTACLE_CLEARANCE);
  const birdRoomIndex = rooms.length > 0
    ? Math.floor(Math.random() * rooms.length)
    : -1;
  const birdRoom = birdRoomIndex >= 0 ? rooms.splice(birdRoomIndex, 1)[0] : null;
  const spot = birdRoom
    ? birdRoom[Math.floor(Math.random() * birdRoom.length)]
    : null;

  // 小鸟所在房间保持空旷，其余封闭空间生成轻质障碍物。
  if (spot) {
    state.bird = new Bird(spot.x, spot.y);
  } else {
    // 找不到封闭空间时，在建筑中部放一只(退化情况)
    state.bird = new Bird(VIEW_W / 2, VIEW_H / 2);
  }

  // 炸弹房间：第1关1个，之后每通关一关增加1个（不超过剩余房间数）
  // 炸弹房间从已选出的非鸟房间中随机挑选，每个房间最多一个炸弹
  const bombCount = Math.min(state.level, rooms.length);
  state.bombs = createRoomBombs(world, rooms, bombCount);
  state.blocks.push(...state.bombs);

  if (rooms.length > 0) {
    const liquidRoomIndex = Math.floor(Math.random() * rooms.length);
    state.liquid = createRoomLiquid(world, rooms.splice(liquidRoomIndex, 1)[0]);
  }
  state.blocks.push(...createRoomObstacles(world, rooms, state.blocks));
  state.blockByBody = new Map(state.blocks.map((block) => [block.body, block]));
  state.liquidBodies = new Set(state.liquid.map((particle) => particle.body));
  state.bombByBody = new Map(state.bombs.map((bomb) => [bomb.body, bomb]));
  state.escapeCheckPending = true;
  state.escapeCheckTimer = 0;

  updateHud();
}

function updateHud() {
  scoreEl.textContent = `关卡 ${state.level}  分数 ${state.score}`;
  if (statusEl) {
    if (state.gameStatus === 'playing') {
      statusEl.textContent = '';
      statusEl.className = 'status';
    } else if (state.gameStatus === 'won') {
      statusEl.textContent = '营救成功！点击/轻触重开';
      statusEl.className = 'status win';
    } else if (state.gameStatus === 'lost') {
      statusEl.textContent = '小鸟遇难…点击/轻触重开';
      statusEl.className = 'status lose';
    }
  }
}

function destroyBlock(block, charred = false) {
  const p = block.body.getPosition();
  const sx = p.x * PPM;
  const sy = (VIEW_TOP - p.y) * PPM;

  world.destroyBody(block.body);
  const index = state.blocks.indexOf(block);
  if (index !== -1) state.blocks.splice(index, 1);
  state.blockByBody.delete(block.body);

  state.score += 1;
  if (charred) {
    particles.spawnCharredBlock(sx, sy, block);
  } else {
    particles.spawnBlock(sx, sy, block);
  }

  sound.playBlockBreak();
}

function dissolveMetalBlock(block) {
  const p = block.body.getPosition();
  particles.spawnGreenVapor(p.x * PPM, (VIEW_TOP - p.y) * PPM, block.w, block.h);

  world.destroyBody(block.body);
  const index = state.blocks.indexOf(block);
  if (index !== -1) state.blocks.splice(index, 1);
  state.blockByBody.delete(block.body);
  scheduleSupportCheck();
}

function igniteWoodBlock(block) {
  block.burnState = 'burning';
  block.burnTimer = 0;
  block.burnDuration = 1.3 + Math.random() * 0.6;
  block.charTimer = 2.5 + Math.random() * 2.5;
  block.burnSeed = Math.random() * Math.PI * 2;
}

function emberTouchesBlock(ember, block) {
  const position = block.body.getPosition();
  const centerX = position.x * PPM;
  const centerY = (VIEW_TOP - position.y) * PPM;
  const angle = block.body.getAngle();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const toLocal = (x, y) => {
    const dx = x - centerX;
    const dy = y - centerY;
    return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
  };
  const from = toLocal(ember.previousX, ember.previousY);
  const to = toLocal(ember.x, ember.y);
  const halfWidth = block.w / 2 + ember.radius;
  const halfHeight = block.h / 2 + ember.radius;
  let first = 0;
  let last = 1;

  for (const [origin, delta, extent] of [
    [from.x, to.x - from.x, halfWidth],
    [from.y, to.y - from.y, halfHeight],
  ]) {
    if (Math.abs(delta) < 1e-8) {
      if (origin < -extent || origin > extent) return false;
      continue;
    }

    let near = (-extent - origin) / delta;
    let far = (extent - origin) / delta;
    if (near > far) [near, far] = [far, near];
    first = Math.max(first, near);
    last = Math.min(last, far);
    if (first > last) return false;
  }
  return true;
}

function checkEmberCollisions() {
  if (state.gameStatus !== 'playing') return;

  for (let i = particles.embers.length - 1; i >= 0; i--) {
    const ember = particles.embers[i];
    const block = state.blocks.find((candidate) =>
      candidate.material === 'wood'
      && !candidate.burnState
      && emberTouchesBlock(ember, candidate)
    );
    if (!block) continue;

    igniteWoodBlock(block);
    particles.embers.splice(i, 1);
  }
}

function updateBurningBlocks(dt) {
  for (const block of [...state.blocks]) {
    if (block.burnState === 'burning') {
      block.burnTimer += dt;
      if (block.burnTimer >= block.burnDuration) {
        block.burnState = 'charred';
      }
    } else if (block.burnState === 'charred') {
      block.charTimer -= dt;
      if (block.charTimer <= 0) {
        destroyBlock(block, true);
        scheduleSupportCheck();
        state.shake = Math.min(1.5, state.shake + 0.25);
        updateHud();
      }
    }
  }
}

function updateDefusedBombs(dt) {
  for (const bomb of [...state.bombs]) {
    if (!bomb.defused || bomb.exploded) continue;
    bomb.defuseTimer -= dt;
    if (bomb.defuseTimer <= 0) {
      // 从世界与数组中移除失效炸弹（不爆炸、不计分、不产生碎片）
      world.destroyBody(bomb.body);
      const bIdx = state.blocks.indexOf(bomb);
      if (bIdx !== -1) state.blocks.splice(bIdx, 1);
      const boIdx = state.bombs.indexOf(bomb);
      if (boIdx !== -1) state.bombs.splice(boIdx, 1);
      state.blockByBody.delete(bomb.body);
      state.bombByBody.delete(bomb.body);
    }
  }
}

function scheduleSupportCheck() {
  state.supportCheckPending = true;
  state.escapeCheckPending = true;
  state.escapeCheckTimer = 0;
}

function checkBlastSupports() {
  const unsupported = ensureUnsupportedBlocksFall(world, state.blocks);
  if (unsupported.length === 0) {
    const moving = state.blocks.some((block) => {
      const velocity = block.body.getLinearVelocity();
      return (
        Math.abs(velocity.x) >= 0.02 ||
        Math.abs(velocity.y) >= 0.02 ||
        Math.abs(block.body.getAngularVelocity()) >= 0.02
      );
    });
    if (!moving) state.supportCheckPending = false;
  }
}

/* ── 冲击波结算 ──
 * 材质决定爆炸的影响方式, 每个构件再叠加独立随机抖动, 让结果带有不确定性:
 *   1. 影响半径 = blastRadius × blastReach × 随机波动
 *      → 玻璃被很远处的冲击波震到, 金属只有贴近爆心才反应
 *   2. 直接摧毁半径 = destroyRadius × blastVuln × 随机波动
 *      → 玻璃从更远处就被炸碎, 金属几乎要贴脸
 *   3. 影响半径内未直接摧毁的构件按 fragility 概率碎裂
 *      → 玻璃成片炸开, 石头金属基本只被推动
 *   4. 冲击波速度 = 基础速度 × blastFactor × 随机波动
 *      → 玻璃被掀飞很远, 金属只轻微晃动
 *   5. 玻璃碎裂会带碎相邻玻璃, 形成连锁崩塌
 */
function applyBlast(wx, wy, { destroyRadius, blastRadius, rotationRadius, exclude = null }) {
  const doomed = [];
  for (const b of state.blocks) {
    if (b.shape === 'bomb' || b === exclude) continue;
    const p = b.body.getPosition();
    const dx = p.x - wx;
    const dy = p.y - wy;
    const d2 = dx * dx + dy * dy;

    const mat = getBlastProps(b.material);
    const reach = blastRadius * mat.blastReach * (0.85 + Math.random() * 0.3);
    if (d2 > reach * reach) continue;

    const killRadius = destroyRadius * mat.blastVuln * (0.85 + Math.random() * 0.3);
    if (d2 <= killRadius * killRadius) {
      doomed.push(b);
      continue;
    }

    const falloff = 1 - Math.sqrt(d2) / reach;
    if (Math.random() < mat.fragility * falloff) doomed.push(b);
  }

  // 玻璃连锁: 被震碎的玻璃会带碎紧邻的玻璃, 玻璃结构因此成片塌落
  const shatterChain = doomed.filter((b) => b.material === 'glass');
  if (shatterChain.length > 0) {
    for (const b of state.blocks) {
      if (b.material !== 'glass' || b === exclude) continue;
      if (doomed.includes(b)) continue;
      const p = b.body.getPosition();
      if (shatterChain.some((s) => {
        const sp = s.body.getPosition();
        const cx = p.x - sp.x;
        const cy = p.y - sp.y;
        return cx * cx + cy * cy <= 1.05 * 1.05;
      })) doomed.push(b);
    }
  }

  for (const b of doomed) destroyBlock(b);

  for (const b of [...state.blocks, ...state.liquid]) {
    if (b === exclude) continue;
    const p = b.body.getPosition();
    const dx = p.x - wx;
    const dy = p.y - wy;
    const d2 = dx * dx + dy * dy;
    const mat = getBlastProps(b.material);
    const reach = blastRadius * mat.blastReach;
    if (d2 > reach * reach) continue;
    const d = Math.sqrt(d2) || 0.001;
    const falloff = 1 - d / reach;
    const speedJitter = 0.7 + Math.random() * 0.6;
    const speed = (1.4 + falloff * 5.6) * mat.blastFactor * speedJitter;
    const flowBoost = b.kind === 'liquid' ? 2 : 1;
    const mass = b.body.getMass();
    if (
      d <= rotationRadius * mat.blastVuln &&
      (b.shape === 'wall' || b.shape === 'beam' || b.support)
    ) {
      b.body.setFixedRotation(false);
    }
    b.body.applyLinearImpulse(
      getExplosionImpulse(dx, dy, d, speed, mass, flowBoost),
      p,
      true
    );
    b.body.applyAngularImpulse((Math.random() - 0.5) * mass * 0.18 * falloff, true);
  }
}

function smash(wx, wy) {
  if (state.gameStatus !== 'playing') return;

  // 直接点中炸弹：立即引爆，不做常规破坏
  for (const bomb of state.bombs) {
    if (bomb.exploded || bomb.defused) continue;
    const p = bomb.body.getPosition();
    const dx = p.x - wx;
    const dy = p.y - wy;
    const hitRadius = bomb.radius / PPM;
    if (dx * dx + dy * dy <= hitRadius * hitRadius) {
      bomb.exploded = true;
      explodeBomb(bomb);
      return;
    }
  }

  const destroyRadius = 1.05;
  const blastRadius = 2.3;
  const rotationRadius = 1.65;

  applyBlast(wx, wy, { destroyRadius, blastRadius, rotationRadius });
  scheduleSupportCheck();
  const sx = wx * PPM;
  const sy = (VIEW_TOP - wy) * PPM;
  particles.spawnBlast(sx, sy, blastRadius * PPM);
  state.shake = Math.min(1.5, state.shake + 0.85);
  updateHud();

  sound.playExplosion();
}

function defuseBomb(bomb) {
  if (bomb.exploded) return;
  const p = bomb.body.getPosition();
  const sx = p.x * PPM;
  const sy = (VIEW_TOP - p.y) * PPM;

  // 散发白雾粒子
  particles.spawnDefuseSmoke(sx, sy);

  // 短暂延迟后从世界与数组中移除炸弹（不爆炸、不伤害小鸟、不计分）
  bomb.defuseTimer = 0.6;
}

function explodeBomb(bomb) {
  const p = bomb.body.getPosition();
  const wx = p.x;
  const wy = p.y;
  const destroyRadius = 1.5;
  const blastRadius = 3.0;

  // 炸弹中心附近的方块被直接毁坏, 冲击波吹动周围方块与液体
  applyBlast(wx, wy, { destroyRadius, blastRadius, rotationRadius: 1.65, exclude: bomb });

  // 炸弹爆炸直接伤害小鸟(在爆炸危险半径内)
  if (state.bird && state.bird.alive && !state.bird.escaped) {
    const sx = state.bird.x;
    const sy = state.bird.y;
    const bx = wx * PPM;
    const by = (VIEW_TOP - wy) * PPM;
    const dx = sx - bx;
    const dy = sy - by;
    const dangerR = blastRadius * PPM + 12;
    if (dx * dx + dy * dy <= dangerR * dangerR) {
      gameLose('炸弹爆炸');
    }
  }

  // 从世界与数组中移除炸弹(不计分、不产生方块碎片)
  world.destroyBody(bomb.body);
  const bIdx = state.blocks.indexOf(bomb);
  if (bIdx !== -1) state.blocks.splice(bIdx, 1);
  const boIdx = state.bombs.indexOf(bomb);
  if (boIdx !== -1) state.bombs.splice(boIdx, 1);
  state.blockByBody.delete(bomb.body);
  state.bombByBody.delete(bomb.body);

  scheduleSupportCheck();
  const sx = wx * PPM;
  const sy = (VIEW_TOP - wy) * PPM;
  particles.spawnBombBlast(sx, sy, blastRadius * PPM);
  state.shake = Math.min(1.5, state.shake + 0.8);
  updateHud();
  sound.playExplosion();
}

function gameWin() {
  if (state.gameStatus !== 'playing') return;
  state.gameStatus = 'won';
  state.statusMsg = '营救成功！';
  state.winFlash = 1.0;
  state.level += 1; // 通关后增加关卡，下一关炸弹房间更多
  updateHud();
  sound.playWin();
}

function gameLose(reason) {
  if (state.gameStatus !== 'playing') return;
  state.gameStatus = 'lost';
  state.statusMsg = reason;
  state.loseFlash = 1.0;
  if (state.bird) state.bird.alive = false;
  state.shake = Math.min(2, state.shake + 1.2);
  updateHud();
  sound.playLose();
}

function toWorld(event) {
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * VIEW_W;
  const py = ((event.clientY - rect.top) / rect.height) * VIEW_H;
  return { px, py, x: px / PPM, y: VIEW_TOP - py / PPM };
}

function fitCanvas() {
  const styles = getComputedStyle(document.body);
  const safeWidth = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
  const safeHeight = parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);
  const availableWidth = Math.max(1, window.innerWidth - safeWidth - 24);
  const availableHeight = Math.max(1, window.innerHeight - safeHeight - 24);
  const fitScale = Math.min(availableWidth / VIEW_W, availableHeight / VIEW_H);
  const scale = fitScale >= 2 ? Math.floor(fitScale) : fitScale;
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
}

function placeStructure(x, y) {
  const layout = BUILD_STRUCTURES[state.selectedStructure];
  if (!layout) return;

  const cellSize = 16;
  const w = layout.columns * cellSize;
  const h = layout.rows * cellSize;
  const material = MATERIALS[state.selectedMaterial];
  const body = world.createBody({
    type: 'dynamic',
    position: new Vec2(x, y),
    linearDamping: 0.05,
    angularDamping: 0.35,
    awake: true,
    allowSleep: true,
  });
  body.createFixture({
    shape: Box(w / 2 / PPM, h / 2 / PPM),
    density: material.density,
    friction: material.friction,
    restitution: material.restitution,
  });

  const variants = textures[state.selectedMaterial].stoneS;
  const block = {
    body,
    key: 'stoneS',
    w,
    h,
    shape: 'placed',
    material: state.selectedMaterial,
    tex: variants[Math.floor(Math.random() * variants.length)],
    rows: layout.rows,
    columns: layout.columns,
    cellSize,
    deco: null,
    flipX: false,
  };
  state.blocks.push(block);
  state.blockByBody.set(body, block);
  scheduleSupportCheck();
}

function refreshBuildToolbar() {
  const toolbar = document.getElementById('build-toolbar');
  const toggleButton = document.getElementById('build-toolbar-toggle');
  if (!toolbar || !toggleButton) return;

  toolbar.dataset.collapsed = String(state.toolbarCollapsed);
  toggleButton.textContent = state.toolbarCollapsed ? '展开' : '收起';
  toggleButton.setAttribute('aria-expanded', String(!state.toolbarCollapsed));
  document.body.classList.toggle('build-toolbar-open', !state.toolbarCollapsed);

  for (const button of document.querySelectorAll('[data-build-material]')) {
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.buildMaterial === state.selectedMaterial)
    );
  }
  for (const button of document.querySelectorAll('[data-build-structure]')) {
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.buildStructure === state.selectedStructure)
    );
  }

  const hint = document.getElementById('build-toolbar-hint');
  if (hint) {
    hint.textContent = state.selectedStructure
      ? `${MATERIALS[state.selectedMaterial].name} ${BUILD_STRUCTURES[state.selectedStructure].label} · 点击场景放置 · Esc 取消`
      : '选择结构后，点击场景放置 · Esc 取消';
  }
}

function setupBuildToolbar() {
  const toggleButton = document.getElementById('build-toolbar-toggle');
  const cancelButton = document.getElementById('build-cancel');
  if (!toggleButton) return;

  toggleButton.addEventListener('click', () => {
    state.toolbarCollapsed = !state.toolbarCollapsed;
    if (state.toolbarCollapsed) state.selectedStructure = null;
    refreshBuildToolbar();
    fitCanvas();
  });

  for (const button of document.querySelectorAll('[data-build-material]')) {
    button.addEventListener('click', () => {
      state.selectedMaterial = button.dataset.buildMaterial;
      refreshBuildToolbar();
    });
  }
  for (const button of document.querySelectorAll('[data-build-structure]')) {
    button.addEventListener('click', () => {
      const structure = button.dataset.buildStructure;
      state.selectedStructure = state.selectedStructure === structure ? null : structure;
      refreshBuildToolbar();
    });
  }
  if (cancelButton) {
    cancelButton.addEventListener('click', () => {
      state.selectedStructure = null;
      refreshBuildToolbar();
    });
  }

  refreshBuildToolbar();
}

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  // 首次交互激活音频上下文（浏览器自动播放策略要求）
  sound.boot();
  sound.resume();
  if (state.gameStatus !== 'playing') {
    rebuild();
    return;
  }
  const p = toWorld(event);
  if (state.selectedStructure) {
    placeStructure(p.x, p.y);
    return;
  }
  state.mouse = { x: p.px, y: p.py };
  smash(p.x, p.y);
});

canvas.addEventListener('pointermove', (event) => {
  const p = toWorld(event);
  state.mouse = { x: p.px, y: p.py };
});

canvas.addEventListener('pointerleave', () => {
  state.mouse = null;
});

canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'r' || event.key === 'R') rebuild();
  if (event.key === 'Escape' && state.selectedStructure) {
    state.selectedStructure = null;
    refreshBuildToolbar();
  }
});

window.addEventListener('resize', fitCanvas);

function drawCrosshair(g, mouse) {
  if (!mouse) return;
  const x = Math.round(mouse.x);
  const y = Math.round(mouse.y);
  const d = 6;

  g.fillStyle = 'rgba(18,24,32,0.85)';
  g.fillRect(x - d, y, d * 2 + 1, 1);
  g.fillRect(x, y - d, 1, d * 2 + 1);

  g.fillStyle = '#ffd76a';
  g.fillRect(x - d + 1, y, d * 2 - 1, 1);
  g.fillRect(x, y - d + 1, 1, d * 2 - 1);

  g.fillStyle = '#fff6cf';
  g.fillRect(x, y, 1, 1);
}

function applyLiquidMetalDeformations() {
  for (const block of state.liquidMetalContacts) {
    const load = state.structuralMetalLoads.get(block);
    const magnitude = load ? Math.hypot(load.x, load.y) : 0;
    const loadDirection = magnitude > 1e-6
      ? { x: load.x / magnitude, y: load.y / magnitude }
      : { x: 0, y: -1 };
    deformMetalBlock(block, loadDirection);
    if (hasReachedMetalDeformationLimit(block)) dissolveMetalBlock(block);
  }
  state.liquidMetalContacts.clear();
  state.structuralMetalLoads.clear();
}

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += dt;

  let steps = 0;
  while (accumulator >= 1 / 60 && steps < 5) {
    state.structuralMetalLoads.clear();
    world.step(1 / 60, 8, 4);
    applyLiquidMetalDeformations();
    accumulator -= 1 / 60;
    steps += 1;
    if (state.supportCheckPending) {
      checkBlastSupports();
    }
  }
  if (steps === 5) accumulator = 0;

  // 更新小鸟
  if (state.bird && state.gameStatus === 'playing') {
    state.bird.update(dt, state.blocks);

    // 检查小鸟是否被坠落方块砸到
    if (state.bird.alive && !state.bird.escaped) {
      if (state.bird.checkBlockCollisions(state.blocks)) {
        gameLose('建筑碎片砸到小鸟');
      }
    }

    // 检查小鸟是否被液体淹没
    if (state.bird.alive && !state.bird.escaped) {
      if (state.bird.checkLiquidCollisions(state.liquid)) {
        gameLose('小鸟被液体淹没');
      }
    }

    // 检查是否可以逃出(每次爆破后延迟检测)
    if (state.escapeCheckPending) {
      state.escapeCheckTimer += dt;
    }
    if (state.escapeCheckPending && state.escapeCheckTimer > 0.3) {
      state.escapeCheckTimer = 0;
      if (state.bird.alive && !state.bird.escaped && !state.bird.flying) {
        state.bird.tryEscape(state.blocks);
      }
      const moving = state.blocks.some((block) => {
        const velocity = block.body.getLinearVelocity();
        return (
          Math.abs(velocity.x) >= 0.02 ||
          Math.abs(velocity.y) >= 0.02 ||
          Math.abs(block.body.getAngularVelocity()) >= 0.02
        );
      });
      if (state.bird.flying || !state.bird.alive || !moving) {
        state.escapeCheckPending = false;
      }
    }

    // 检查通关
    if (state.bird.escaped && state.gameStatus === 'playing') {
      gameWin();
    }
  }

  if (state.gameStatus === 'playing') {
    state.emberSpawnTimer -= dt;
    if (state.emberSpawnTimer <= 0) {
      particles.spawnEmber();
      state.emberSpawnTimer = 4 + Math.random() * 7;
    }
  }

  renderer.update(dt);
  particles.update(dt);
  checkEmberCollisions();
  updateBurningBlocks(dt);
  updateDefusedBombs(dt);
  state.shake = Math.max(0, state.shake - dt * 4.5);
  state.winFlash = Math.max(0, state.winFlash - dt * 0.8);
  state.loseFlash = Math.max(0, state.loseFlash - dt * 0.8);

  const shakeAmp = state.shake * state.shake * 7;
  const ox = Math.round((Math.random() * 2 - 1) * shakeAmp);
  const oy = Math.round((Math.random() * 2 - 1) * shakeAmp);

  ctx.save();
  ctx.translate(ox, oy);
  renderer.draw(state);
  particles.draw(ctx);

  // 绘制小鸟(在粒子之上，使它始终可见)
  if (state.bird) state.bird.draw(ctx);

  ctx.restore();

  // 闪光效果
  if (particles.flash > 0) {
    ctx.fillStyle = `rgba(255,240,210,${particles.flash * 0.16})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // 胜利闪光(金色)
  if (state.winFlash > 0) {
    ctx.fillStyle = `rgba(255,224,100,${state.winFlash * 0.25})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // 失败闪光(红色)
  if (state.loseFlash > 0) {
    ctx.fillStyle = `rgba(220,60,40,${state.loseFlash * 0.2})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  drawCrosshair(ctx, state.mouse);
  requestAnimationFrame(frame);
}

function init() {
  textures = createTextures();
  setupWorld();
  renderer = new Renderer(ctx);
  particles = new Particles();
  rebuild();
  setupBuildToolbar();
  fitCanvas();
  requestAnimationFrame(frame);
}

init();