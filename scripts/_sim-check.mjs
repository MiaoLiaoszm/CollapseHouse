import { World, Vec2, Box } from 'planck';
import { generateCity, PPM, GROUND_Y, VIEW_W } from '../src/building.js';

function makeWorld() {
  const world = new World(new Vec2(0, -9.8));
  const ground = world.createBody({ type: 'static', position: new Vec2(VIEW_W / PPM / 2, GROUND_Y - 0.5) });
  ground.createFixture({ shape: Box(8.5, 0.5), friction: 0.9 });
  const wallLeft = world.createBody({ type: 'static', position: new Vec2(-0.35, 5.5) });
  wallLeft.createFixture({ shape: Box(0.2, 5.5), friction: 0.5 });
  const wallRight = world.createBody({ type: 'static', position: new Vec2(VIEW_W / PPM + 0.35, 5.5) });
  wallRight.createFixture({ shape: Box(0.2, 5.5), friction: 0.5 });
  return world;
}

const fakeTextures = new Proxy({}, {
  get: (_, mat) => new Proxy({}, { get: (__, key) => [null] })
});

function run(label, click) {
  const world = makeWorld();
  const blocks = generateCity(world, fakeTextures);
  const start = blocks.map((b) => {
    const p = b.body.getPosition();
    return { x: p.x * PPM, y: p.y * PPM };
  });

  const xs = [...new Set(start.map((p) => Math.round(p.x)))].sort((a, b) => a - b);
  let groups = [];
  let cur = [xs[0]];
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] - xs[i - 1] > 20) { groups.push(cur); cur = [xs[i]]; }
    else cur.push(xs[i]);
  }
  groups.push(cur);
  groups = groups.map((g) => [g[0], g[g.length - 1]]);

  console.log(`\n[${label}] blocks=${blocks.length} awake=${blocks.filter((b) => b.body.isAwake()).length}`);
  console.log('buildings(px):', groups.map((g) => `${g[0]}~${g[1]}`).join('  '));

  let doomed = [];
  if (click) {
    const wx = (groups[0][0] + 34) / PPM;
    const wy = 0.9;
    doomed = blocks.filter((b) => {
      const p = b.body.getPosition();
      const dx = p.x - wx;
      const dy = p.y - wy;
      return dx * dx + dy * dy <= 1.05 * 1.05;
    });
    for (const b of doomed) world.destroyBody(b.body);
    for (const b of blocks) {
      if (doomed.includes(b)) continue;
      const p = b.body.getPosition();
      const dx = p.x - wx;
      const dy = p.y - wy;
      const d2 = dx * dx + dy * dy;
      if (d2 > 2.3 * 2.3) continue;
      const d = Math.sqrt(d2) || 0.001;
      const falloff = 1 - d / 2.3;
      const speed = 1.4 + falloff * 5.6;
      const mass = b.body.getMass();
      b.body.applyLinearImpulse(new Vec2((dx / d) * speed * mass, ((dy / d) + 0.28) * speed * mass), p, true);
      b.body.applyAngularImpulse((Math.random() - 0.5) * mass * 1.1, true);
    }
    console.log(`click at (${(wx * PPM).toFixed(0)},${(wy * PPM).toFixed(0)}) destroyed=${doomed.length}`);
  }

  const byGroup = groups.map(() => ({ total: 0, moved: 0, max: 0 }));
  const awakeLog = [];
  for (let s = 1; s <= 300; s++) {
    world.step(1 / 60, 8, 3);
    if (s % 60 === 0) {
      const a = groups.map(() => 0);
      blocks.forEach((b, i) => {
        if (doomed.includes(b)) return;
        const gi = groups.findIndex((g) => start[i].x >= g[0] - 2 && start[i].x <= g[1] + 2);
        if (gi >= 0 && b.body.isAwake()) a[gi]++;
      });
      awakeLog.push(`t=${s / 60}s:${a.join('/')}`);
    }
  }

  blocks.forEach((b, i) => {
    if (doomed.includes(b)) return;
    const gi = groups.findIndex((g) => start[i].x >= g[0] - 2 && start[i].x <= g[1] + 2);
    if (gi < 0) return;
    byGroup[gi].total++;
    const p = b.body.getPosition();
    const d = Math.hypot(p.x * PPM - start[i].x, p.y * PPM - start[i].y);
    if (d > 1) byGroup[gi].moved++;
    byGroup[gi].max = Math.max(byGroup[gi].max, d);
  });

  console.log('awake over time:', awakeLog.join(' | '));
  console.log('final per building:', byGroup.map((s, i) => `b${i + 1} moved=${s.moved}/${s.total} max=${s.max.toFixed(0)}px`).join(' | '));
}

run('no interaction', false);
run('click building 1 base', true);
run('click building 1 top', true);