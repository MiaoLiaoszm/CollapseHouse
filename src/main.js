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

const state = {
  blocks: [],
  liquid: [],
  bombs: [],
  blockByBody: new Map(),
  liquidBodies: new Set(),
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
};

let world;
let textures;
let renderer;
let particles;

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

  // 物理接触后解算：方块间碰撞音 + 液体落水滴声
  world.on('post-solve', (contact, impulse) => {
    const normalImpulse = impulse && impulse.normalImpulses
      ? impulse.normalImpulses[0]
      : 0;
    const bA = contact.getFixtureA().getBody();
    const bB = contact.getFixtureB().getBody();
    const bombA = state.bombByBody.get(bA);
    const bombB = state.bombByBody.get(bB);
    const bomb = bombA || bombB;
    if (bomb && !bomb.exploded) {
      const otherBody = bombA ? bB : bA;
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

    if (normalImpulse < 0.4) return;

    const isLiquidA = state.liquidBodies.has(bA);
    const isLiquidB = state.liquidBodies.has(bB);
    const isBlockA = state.blockByBody.has(bA);
    const isBlockB = state.blockByBody.has(bB);
    if (isBlockA || isBlockB) {
      state.supportCheckPending = true;
    }

    // 液体与任何物体接触 -> 水滴声
    if (isLiquidA || isLiquidB) {
      sound.playWaterDrip();
      return;
    }

    // 方块与方块碰撞 -> 根据冲量播放撞击音
    if (isBlockA && isBlockB) {
      sound.playImpact(normalImpulse);
    }
  });
}

function rebuild() {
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
  state.blocks.push(...createRoomObstacles(world, rooms));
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

function destroyBlock(block) {
  const p = block.body.getPosition();
  const sx = p.x * PPM;
  const sy = (VIEW_TOP - p.y) * PPM;

  world.destroyBody(block.body);
  const index = state.blocks.indexOf(block);
  if (index !== -1) state.blocks.splice(index, 1);
  state.blockByBody.delete(block.body);

  state.score += 1;
  particles.spawnBlock(sx, sy, block);

  sound.playBlockBreak();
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

function smash(wx, wy) {
  if (state.gameStatus !== 'playing') return;

  // 直接点中炸弹：立即引爆，不做常规破坏
  for (const bomb of state.bombs) {
    if (bomb.exploded) continue;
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

  const doomed = [];
  for (const b of state.blocks) {
    if (b.shape === 'bomb') continue; // 炸弹不被普通点击销毁
    const p = b.body.getPosition();
    const dx = p.x - wx;
    const dy = p.y - wy;
    if (dx * dx + dy * dy <= destroyRadius * destroyRadius) doomed.push(b);
  }
  for (const b of doomed) destroyBlock(b);

  for (const b of [...state.blocks, ...state.liquid]) {
    const p = b.body.getPosition();
    const dx = p.x - wx;
    const dy = p.y - wy;
    const d2 = dx * dx + dy * dy;
    if (d2 > blastRadius * blastRadius) continue;
    const d = Math.sqrt(d2) || 0.001;
    const falloff = 1 - d / blastRadius;
    const speed = 1.4 + falloff * 5.6;
    const flowBoost = b.kind === 'liquid' ? 2 : 1;
    const mass = b.body.getMass();
    if (
      d <= rotationRadius &&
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
  scheduleSupportCheck();
  const sx = wx * PPM;
  const sy = (VIEW_TOP - wy) * PPM;
  particles.spawnBlast(sx, sy, blastRadius * PPM);
  state.shake = Math.min(1.5, state.shake + 0.85);
  updateHud();

  sound.playExplosion();
}

function explodeBomb(bomb) {
  const p = bomb.body.getPosition();
  const wx = p.x;
  const wy = p.y;
  const destroyRadius = 1.5;
  const blastRadius = 3.0;

  // 炸弹中心附近的方块被直接毁坏
  const doomed = [];
  for (const b of state.blocks) {
    if (b === bomb) continue;
    const bp = b.body.getPosition();
    const dx = bp.x - wx;
    const dy = bp.y - wy;
    if (dx * dx + dy * dy <= destroyRadius * destroyRadius) doomed.push(b);
  }
  for (const b of doomed) destroyBlock(b);

  // 冲击波吹动周围方块与液体
  for (const b of [...state.blocks, ...state.liquid]) {
    if (b === bomb) continue;
    const bp = b.body.getPosition();
    const dx = bp.x - wx;
    const dy = bp.y - wy;
    const d2 = dx * dx + dy * dy;
    if (d2 > blastRadius * blastRadius) continue;
    const d = Math.sqrt(d2) || 0.001;
    const falloff = 1 - d / blastRadius;
    const speed = 1.4 + falloff * 5.6;
    const flowBoost = b.kind === 'liquid' ? 2 : 1;
    const mass = b.body.getMass();
    if (
      d <= 1.65 &&
      (b.shape === 'wall' || b.shape === 'beam' || b.support)
    ) {
      b.body.setFixedRotation(false);
    }
    b.body.applyLinearImpulse(
      getExplosionImpulse(dx, dy, d, speed, mass, flowBoost),
      bp,
      true
    );
    b.body.applyAngularImpulse((Math.random() - 0.5) * mass * 0.18 * falloff, true);
  }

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
  if (reason.includes('液体')) sound.playWaterSplash();
  else sound.playLose();
}

function toWorld(event) {
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * VIEW_W;
  const py = ((event.clientY - rect.top) / rect.height) * VIEW_H;
  return { px, py, x: px / PPM, y: VIEW_TOP - py / PPM };
}

function fitCanvas() {
  const scale = Math.max(
    1,
    Math.floor(Math.min((window.innerWidth - 36) / VIEW_W, (window.innerHeight - 36) / VIEW_H))
  );
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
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

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += dt;

  let steps = 0;
  while (accumulator >= 1 / 60 && steps < 5) {
    world.step(1 / 60, 8, 4);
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

  renderer.update(dt);
  particles.update(dt);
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
  fitCanvas();
  requestAnimationFrame(frame);
}

init();
