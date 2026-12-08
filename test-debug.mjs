import { World, Vec2, Box } from 'planck';
import { generateCity, PPM, VIEW_W, GROUND_Y } from './src/building.js';

const KEYS = ['stoneL','stoneM','stoneS','brick','roofTri','roofTriS','pillarS','pillar','pillarTall','pillarHuge','halfRound'];
const MATS = ['stone','wood','glass','metal'];
function fakeTextures() {
  const out = {};
  for (const m of MATS) {
    out[m] = {};
    for (const k of KEYS) out[m][k] = [null];
  }
  for (const k of ['stoneL','stoneM','stoneS','brick']) out[k] = out.stone[k];
  out.roofTri = [null]; out.roofTriS = [null];
  out.pillarS = [null]; out.pillar = [null]; out.pillarTall = [null]; out.pillarHuge = [null]; out.halfRound = [null];
  return out;
}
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
function makeWorld() {
  const world = new World(new Vec2(0, -9.8));
  const ground = world.createBody({ type: 'static', position: new Vec2(VIEW_W / PPM / 2, GROUND_Y - 0.5) });
  ground.createFixture({ shape: Box(8.5, 0.5), friction: 0.9 });
  return world;
}
function bounds(b) {
  const p = b.body.getPosition();
  const a = b.body.getAngle();
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
  let f = b.body.getFixtureList();
  while (f) {
    const s = f.getShape();
    const verts = s.m_vertices;
    if (verts && verts.length) {
      for (const v of verts) {
        const wx = p.x + (Math.cos(a) * v.x - Math.sin(a) * v.y);
        const wy = p.y + (Math.sin(a) * v.x + Math.cos(a) * v.y);
        minX = Math.min(minX, wx); maxX = Math.max(maxX, wx);
        minY = Math.min(minY, wy); maxY = Math.max(maxY, wy);
      }
    } else {
      const r = s.m_radius || 0;
      minX = Math.min(minX, p.x - r); maxX = Math.max(maxX, p.x + r);
      minY = Math.min(minY, p.y - r); maxY = Math.max(maxY, p.y + r);
    }
    f = f.getNext();
  }
  return { minX, maxX, minY, maxY, p, a };
}

const world = makeWorld();
const rnd = mulberry32(Number(process.env.SEED || 1000));
Math.random = rnd;
const blocks = generateCity(world, fakeTextures());
Math.random = Math.random;

// 建筑以休眠状态生成, 推进少量步仅用于建立接触(不会唤醒/移动刚体)
for (let i = 0; i < 20; i++) world.step(1 / 60, 10, 10);

console.log('GROUND top =', GROUND_Y, 'blocks =', blocks.length);
const rows = blocks.map((b, i) => ({ i, key: b.key, mat: b.material, shape: b.shape, ...bounds(b) }));
rows.sort((a, b) => a.minY - b.minY);
console.log('--- lowest 15 by minY (yPx above ground) ---');
for (const r of rows.slice(0, 15)) {
  console.log(`#${r.i} ${r.key} ${r.mat} ${r.shape} minYpx=${((r.minY - GROUND_Y) * PPM).toFixed(1)} maxYpx=${((r.maxY - GROUND_Y) * PPM).toFixed(1)} xpx=${(r.minX * PPM).toFixed(0)}-${(r.maxX * PPM).toFixed(0)} ang=${r.a.toFixed(3)}`);
}
console.log('--- highest 8 ---');
for (const r of rows.slice(-8)) {
  console.log(`#${r.i} ${r.key} ${r.mat} ${r.shape} minYpx=${((r.minY - GROUND_Y) * PPM).toFixed(1)} maxYpx=${((r.maxY - GROUND_Y) * PPM).toFixed(1)} ang=${r.a.toFixed(3)}`);
}
let rot = 0, below = 0;
for (const r of rows) {
  if (Math.abs(r.a) > 0.3) rot++;
  if (r.minY < GROUND_Y - 0.02) below++;
}
console.log('rotated>0.3 =', rot, 'belowGround =', below);
console.log('--- all blocks (by index) ---');
const allRows = rows.slice().sort((a,b)=>a.i-b.i);
for (const r of allRows) {
  console.log(`#${r.i} ${r.key} ${r.mat} ${r.shape} minYpx=${((r.minY - GROUND_Y) * PPM).toFixed(1)} maxYpx=${((r.maxY - GROUND_Y) * PPM).toFixed(1)} xpx=${(r.minX * PPM).toFixed(0)}-${(r.maxX * PPM).toFixed(0)} ang=${r.a.toFixed(3)}`);
}
console.log('--- rotated > 0.3 ---');
let shown = 0;
for (const r of rows) {
  if (Math.abs(r.a) > 0.3 && shown < 15) {
    shown++;
    console.log(`#${r.i} ${r.key} ${r.mat} ${r.shape} minYpx=${((r.minY - GROUND_Y) * PPM).toFixed(1)} maxYpx=${((r.maxY - GROUND_Y) * PPM).toFixed(1)} xpx=${(r.minX * PPM).toFixed(0)}-${(r.maxX * PPM).toFixed(0)} ang=${r.a.toFixed(3)}`);
  }
}

// 真实接触统计: 没有任何 touching 接触的刚体就是真正悬空的
const contactCount = new Map();
for (const b of blocks) contactCount.set(b.body, 0);
let cl = world.getContactList();
while (cl) {
  const c = cl;
  if (c.isTouching()) {
    const a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody();
    if (contactCount.has(a)) contactCount.set(a, contactCount.get(a) + 1);
    if (contactCount.has(b)) contactCount.set(b, contactCount.get(b) + 1);
  }
  cl = cl.getNext();
}
let noContact = 0;
for (const b of blocks) {
  if (contactCount.get(b.body) === 0) {
    noContact++;
    if (noContact <= 12) {
      const r = rows.find(x => x.i === blocks.indexOf(b));
      console.log(`NO-CONTACT #${blocks.indexOf(b)} ${b.key} ${b.material} minYpx=${((r.minY - GROUND_Y) * PPM).toFixed(1)} ang=${r.a.toFixed(3)}`);
    }
  }
}
console.log('truly-floating (no touching contacts) =', noContact);

// 穿透检测: 任意两块构件 AABB 在 x/y 上同时重叠超过 0.5px 即视为初始穿插
let penetrations = 0, worstPen = 0, worstPair = '';
for (let i = 0; i < rows.length; i++) {
  for (let j = i + 1; j < rows.length; j++) {
    const a = rows[i], b = rows[j];
    const ox = (Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX)) * PPM;
    const oy = (Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY)) * PPM;
    if (ox > 0.5 && oy > 0.5) {
      penetrations++;
      const pen = Math.min(ox, oy);
      if (pen > worstPen) { worstPen = pen; worstPair = `#${a.i}(${a.key}) & #${b.i}(${b.key}) ox=${ox.toFixed(1)} oy=${oy.toFixed(1)}`; }
    }
  }
}
console.log('penetrating pairs =', penetrations, 'worst =', worstPen.toFixed(1) + 'px', worstPair);