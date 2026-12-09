import { World, Vec2, Box } from 'planck';
import assert from 'node:assert/strict';
import {
  findUnsupportedBlocks,
  generateCity,
  PPM,
  VIEW_W,
  GROUND_Y,
} from './src/building.js';

const KEYS = ['stoneL','stoneM','stoneS','brick','roofTri','roofTriS','halfRound'];
const MATS = ['stone','wood','glass','metal'];
function fakeTextures() {
  const out = {};
  for (const m of MATS) {
    out[m] = {};
    for (const k of KEYS) out[m][k] = [null];
  }
  for (const k of ['stoneL','stoneM','stoneS','brick']) out[k] = out.stone[k];
  out.roofTri = [null]; out.roofTriS = [null];
  out.halfRound = [null];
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

function blockBounds(b) {
  const p = b.body.getPosition();
  const a = b.body.getAngle();
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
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

function analyze(world, blocks, label) {
  const touching = new Map();
  for (const b of blocks) touching.set(b.body, 0);
  let cl = world.getContactList();
  while (cl) {
    if (cl.isTouching()) {
      const a = cl.getFixtureA().getBody();
      const b = cl.getFixtureB().getBody();
      if (touching.has(a)) touching.set(a, touching.get(a) + 1);
      if (touching.has(b)) touching.set(b, touching.get(b) + 1);
    }
    cl = cl.getNext();
  }

  const bounds = blocks.map(blockBounds);
  let floating = 0, tilted = 0, belowGround = 0, maxTilt = 0;
  for (let i = 0; i < blocks.length; i++) {
    const A = bounds[i];
    if (touching.get(blocks[i].body) === 0) {
      floating++;
      if (floating <= 8) {
        console.log(`  FLOAT #${i} ${blocks[i].key} ${blocks[i].material} yPx=${((A.minY - GROUND_Y) * PPM).toFixed(1)} ang=${A.a.toFixed(3)}`);
      }
    }
    if (Math.abs(A.a) > 0.3) tilted++;
    if (Math.abs(A.a) > maxTilt) maxTilt = Math.abs(A.a);
    if (A.minY < GROUND_Y - 0.02) belowGround++;
  }

  console.log(`[${label}] blocks=${blocks.length} floating=${floating} tilted=${tilted} (maxTilt=${maxTilt.toFixed(3)}) belowGround=${belowGround}`);
  return { floating, tilted, belowGround, maxTilt };
}

let totalFloating = 0;
let totalTilted = 0;
let totalBelow = 0;
let worstTilt = 0;
let awakeDrift = 0;
let supportBlocksFound = false;
let stackedSupportsFound = false;
const runs = 40;
const seedBase = 1000;
for (let r = 0; r < runs; r++) {
  const world = makeWorld();
  const rnd = mulberry32(seedBase + r * 7919);
  const origRandom = Math.random;
  Math.random = rnd;
  const blocks = generateCity(world, fakeTextures());
  Math.random = origRandom;
  assert.ok(!blocks.some((b) => b.shape === 'pillar'), 'Generated city should not use pillar shapes');
  assert.deepEqual(
    findUnsupportedBlocks(world, blocks),
    [],
    'Every generated rigid body must have an upward support path to the ground'
  );
  const supportBlocks = blocks.filter((b) => b.support);
  supportBlocksFound ||= supportBlocks.length > 0;
  assert.ok(supportBlocks.every((b) => b.shape === 'rect' && b.w === 16 && b.h === 8));
  stackedSupportsFound ||= supportBlocks.some((a) => supportBlocks.some((b) => {
    if (a === b) return false;
    const pa = a.body.getPosition();
    const pb = b.body.getPosition();
    const sameX = Math.abs(pa.x - pb.x) * PPM < 1;
    const stacked = Math.abs(Math.abs(pa.y - pb.y) * PPM - 8) < 1;
    return sameX && stacked;
  }));

  const s = analyze(world, blocks, `run ${r}`);
  totalFloating += s.floating;
  totalTilted += s.tilted;
  totalBelow += s.belowGround;
  if (s.maxTilt > worstTilt) worstTilt = s.maxTilt;

  for (const b of blocks) b.body.setAwake(true);
  for (let i = 0; i < 300; i++) world.step(1 / 60, 10, 10);
  const w = analyze(world, blocks, `run ${r} awake300`);
  awakeDrift += w.floating + w.belowGround;
}

assert.ok(supportBlocksFound, 'Generated floors should have rigid-body supports');
assert.ok(stackedSupportsFound, 'Some generated floors should use vertically stacked support blocks');

console.log(`\nTOTAL across ${runs} runs (after generation): floating=${totalFloating} tilted=${totalTilted} belowGround=${totalBelow} worstTilt=${worstTilt.toFixed(3)}`);
console.log(`TOTAL unstable after waking + 300 steps: ${awakeDrift}`);