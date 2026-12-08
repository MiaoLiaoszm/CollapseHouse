import { World, Vec2, Box } from 'planck';
import {
  PPM,
  VIEW_W,
  VIEW_H,
  VIEW_TOP,
  GROUND_Y,
  createTextures,
  generateCity,
} from './building.js';
import { Renderer } from './render.js';
import { Particles } from './particles.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const scoreEl = document.getElementById('score');

const state = {
  blocks: [],
  score: 0,
  shake: 0,
  mouse: null,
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
}

function rebuild() {
  for (const b of state.blocks) world.destroyBody(b.body);
  state.blocks = [];
  state.score = 0;
  state.shake = 0;
  particles.flash = 0;
  particles.chips.length = 0;
  particles.dust.length = 0;
  particles.rings.length = 0;
  state.blocks = generateCity(world, textures);
  updateHud();
}

function updateHud() {
  scoreEl.textContent = String(state.score);
}

function destroyBlock(block) {
  const p = block.body.getPosition();
  const sx = p.x * PPM;
  const sy = (VIEW_TOP - p.y) * PPM;

  world.destroyBody(block.body);
  const index = state.blocks.indexOf(block);
  if (index !== -1) state.blocks.splice(index, 1);

  state.score += 1;
  particles.spawnBlock(sx, sy, block);
}

function smash(wx, wy) {
  const destroyRadius = 1.05;
  const blastRadius = 2.3;

  const doomed = [];
  for (const b of state.blocks) {
    const p = b.body.getPosition();
    const dx = p.x - wx;
    const dy = p.y - wy;
    if (dx * dx + dy * dy <= destroyRadius * destroyRadius) doomed.push(b);
  }
  for (const b of doomed) destroyBlock(b);

  for (const b of state.blocks) {
    const p = b.body.getPosition();
    const dx = p.x - wx;
    const dy = p.y - wy;
    const d2 = dx * dx + dy * dy;
    if (d2 > blastRadius * blastRadius) continue;
    const d = Math.sqrt(d2) || 0.001;
    const falloff = 1 - d / blastRadius;
    const speed = 1.4 + falloff * 5.6;
    const mass = b.body.getMass();
    b.body.applyLinearImpulse(
      new Vec2((dx / d) * speed * mass, ((dy / d) + 0.28) * speed * mass),
      p,
      true
    );
    b.body.applyAngularImpulse((Math.random() - 0.5) * mass * 1.1, true);
  }

  const sx = wx * PPM;
  const sy = (VIEW_TOP - wy) * PPM;
  particles.spawnBlast(sx, sy, blastRadius * PPM);
  state.shake = Math.min(1.5, state.shake + 0.85);
  updateHud();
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
    world.step(1 / 60, 8, 3);
    accumulator -= 1 / 60;
    steps += 1;
  }
  if (steps === 5) accumulator = 0;

  renderer.update(dt);
  particles.update(dt);
  state.shake = Math.max(0, state.shake - dt * 4.5);

  const shakeAmp = state.shake * state.shake * 7;
  const ox = Math.round((Math.random() * 2 - 1) * shakeAmp);
  const oy = Math.round((Math.random() * 2 - 1) * shakeAmp);

  ctx.save();
  ctx.translate(ox, oy);
  renderer.draw(state);
  particles.draw(ctx);
  ctx.restore();

  if (particles.flash > 0) {
    ctx.fillStyle = `rgba(255,240,210,${particles.flash * 0.16})`;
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