import { World, Vec2, Box } from 'planck';
import { generateCity, PPM, VIEW_W, GROUND_Y } from './src/building.js';

const KEYS = ['stoneL', 'stoneM', 'stoneS', 'brick', 'roofTri', 'roofTriS', 'pillarS', 'pillar', 'pillarTall', 'pillarHuge', 'halfRound'];
function fakeTextures() {
  const out = {};
  for (const m of ['stone', 'wood', 'glass', 'metal']) {
    out[m] = {};
    for (const k of KEYS) out[m][k] = [null];
  }
  for (const k of ['stoneL', 'stoneM', 'stoneS', 'brick']) out[k] = out.stone[k];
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

const VEL = Number(process.env.VEL || 10);
const POS = Number(process.env.POS || 10);
const runs = Number(process.env.RUNS || 40);
let seedBad = 0, totTilt = 0, totFallen = 0, colTilt = 0, byKey = {};
for (let r = 0; r < runs; r++) {
  const world = makeWorld();
  const seed = 1000 + r * 7919;
  Math.random = mulberry32(seed);
  const blocks = generateCity(world, fakeTextures());
  Math.random = Math.random;
  const start = blocks.map((b) => { const p = b.body.getPosition(); return { x: p.x, y: p.y }; });
  for (const b of blocks) b.body.setAwake(true);
  for (let i = 0; i < 300; i++) world.step(1 / 60, VEL, POS);
  let tilt = 0, fallen = 0, ct = 0;
  for (let k = 0; k < blocks.length; k++) {
    const b = blocks[k];
    const p = b.body.getPosition();
    const bad = Math.abs(b.body.getAngle()) > 0.3 || (start[k].y - p.y) * PPM > 20;
    if (Math.abs(b.body.getAngle()) > 0.3) { tilt++; if (b.shape === 'column') ct++; }
    if ((start[k].y - p.y) * PPM > 20) fallen++;
    if (bad) byKey[b.key] = (byKey[b.key] || 0) + 1;
  }
  totTilt += tilt; totFallen += fallen; colTilt += ct;
  if (tilt || fallen) seedBad++;
}
console.log(`VEL=${VEL}/${POS} seeds=${runs} seedsBad=${seedBad} tilted=${totTilt} fallen=${totFallen} columnTilted=${colTilt}`);
console.log('byKey:', JSON.stringify(byKey));