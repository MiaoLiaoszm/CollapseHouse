import assert from 'node:assert/strict';
import { Box, Circle, Vec2, World } from 'planck';
import { deformMetalBlock, hasReachedMetalDeformationLimit } from './src/building.js';
import { Particles } from './src/particles.js';

const world = new World(new Vec2(0, 0));
const body = world.createBody({ type: 'dynamic' });
body.createFixture({ shape: Box(0.5, 0.25), density: 1.9, friction: 0.42, restitution: 0.03 });
const block = { body, material: 'metal', shape: 'rect', w: 32, h: 16 };
const originalTop = body.getFixtureList().getAABB(0).upperBound.y;

assert.equal(hasReachedMetalDeformationLimit(block), false);
assert.equal(deformMetalBlock(block, { x: 0, y: -1 }), true);
const firstDeformation = block.plasticVertices.map((vertex) => [...vertex]);
const deformedTop = body.getFixtureList().getAABB(0).upperBound.y;
assert.ok(deformedTop < originalTop, 'metal fixture should permanently dent on the contacted side');

world.step(1 / 60);
assert.deepEqual(block.plasticVertices, firstDeformation, 'deformation should not spring back');

for (let i = 0; i < 100; i++) deformMetalBlock(block, { x: 0, y: -1 });
assert.equal(deformMetalBlock(block, { x: 0, y: -1 }), false, 'deformation should have a safe limit');
const maxVertexDisplacement = Math.max(...block.plasticVertices.map((vertex, index) =>
  Math.hypot(
    vertex[0] - block.originalPlasticVertices[index][0],
    vertex[1] - block.originalPlasticVertices[index][1],
  ),
));
assert.ok(maxVertexDisplacement > 7.2, 'metal should deform more than the previous limit');
assert.ok(maxVertexDisplacement <= 11.2 + 1e-6, 'metal deformation should stay within the new safe limit');
assert.equal(hasReachedMetalDeformationLimit(block), true, 'metal should be ready to dissolve at its deformation limit');

const particles = new Particles();
particles.spawnGreenVapor(20, 30, block.w, block.h);
assert.ok(particles.smoke.length >= 24, 'dissolving metal should emit a visible vapor cloud');
assert.ok(particles.smoke.some((particle) => particle.color === '#3bdf58'), 'vapor should be green');

for (const [shape, width, height] of [
  ['triangle', 32, 32],
  ['halfRound', 32, 16],
  ['trapezoid', 32, 16],
]) {
  const specialBody = world.createBody({ type: 'dynamic' });
  specialBody.createFixture({ shape: Box(width / 64, height / 64), density: 1.9 });
  const specialBlock = {
    body: specialBody,
    material: 'metal',
    shape,
    w: width,
    h: height,
  };
  assert.equal(deformMetalBlock(specialBlock, { x: 0, y: -1 }), true, `${shape} metal should support permanent deformation`);
  for (let i = 0; i < 100; i++) deformMetalBlock(specialBlock, { x: 0, y: -1 });
  assert.equal(hasReachedMetalDeformationLimit(specialBlock), true, `${shape} metal should reach its dissolution limit`);
}

const woodBody = world.createBody({ type: 'dynamic' });
woodBody.createFixture({ shape: Box(0.5, 0.25), density: 0.52 });
const woodBlock = { body: woodBody, material: 'wood', shape: 'rect', w: 32, h: 16 };
assert.equal(deformMetalBlock(woodBlock, { x: 0, y: -1 }), false);

const contactWorld = new World(new Vec2(0, -9.8));
const floorBody = contactWorld.createBody({
  type: 'static',
  position: new Vec2(0, -0.5),
});
floorBody.createFixture({ shape: Box(2, 0.25) });
const contactMetalBody = contactWorld.createBody({ type: 'dynamic' });
contactMetalBody.createFixture({ shape: Box(0.5, 0.25), density: 1.9 });
const contactMetalBlock = {
  body: contactMetalBody,
  material: 'metal',
  shape: 'rect',
  w: 32,
  h: 16,
};
const upperBody = contactWorld.createBody({
  type: 'dynamic',
  position: new Vec2(0, 0.5),
});
upperBody.createFixture({ shape: Box(0.5, 0.25), density: 2 });
const upperBlock = { body: upperBody, material: 'wood' };
const liquidBody = contactWorld.createBody({
  type: 'dynamic',
  position: new Vec2(0.65, 0),
});
liquidBody.createFixture({ shape: Circle(0.15), density: 0.45, restitution: 0 });
liquidBody.setLinearVelocity(new Vec2(-1, 0));
let liquidContactDetected = false;
let liquidContactThisStep = false;
let sideContactDetected = false;
let structuralLoadDetected = false;
let deformationFrames = 0;
let currentLoad = { x: 0, y: 0 };
contactWorld.on('post-solve', (contact, impulse) => {
  const bodyA = contact.getFixtureA().getBody();
  const bodyB = contact.getFixtureB().getBody();
  const worldManifold = contact.getWorldManifold(null);
  if (!worldManifold) return;
  const metalIsA = bodyA === contactMetalBody;
  const metalIsB = bodyB === contactMetalBody;
  if (!metalIsA && !metalIsB) return;

  if ((metalIsA && bodyB === liquidBody) || (metalIsB && bodyA === liquidBody)) {
    liquidContactDetected = true;
    liquidContactThisStep = true;
    if (Math.abs(worldManifold.normal.x) > 0.9) sideContactDetected = true;
  }

  const otherBody = metalIsA ? bodyB : bodyA;
  if (otherBody !== upperBody) return;
  const sign = metalIsA ? -1 : 1;
  const pointCount = contact.getManifold().pointCount;
  const impulses = impulse && impulse.normalImpulses ? impulse.normalImpulses : [];
  const centerY = contactMetalBody.getWorldCenter().y;
  for (let i = 0; i < pointCount; i++) {
    if (worldManifold.points[i].y <= centerY) continue;
    const magnitude = impulses[i] || 0;
    const forceY = worldManifold.normal.y * sign * magnitude;
    if (forceY >= 0) continue;
    currentLoad.x += worldManifold.normal.x * sign * magnitude;
    currentLoad.y += forceY;
    structuralLoadDetected = true;
  }
});
for (let i = 0; i < 90; i++) {
  currentLoad = { x: 0, y: 0 };
  liquidContactThisStep = false;
  contactWorld.step(1 / 60, 8, 4);
  if (!liquidContactThisStep) continue;
  const magnitude = Math.hypot(currentLoad.x, currentLoad.y);
  const loadDirection = magnitude > 1e-6
    ? { x: currentLoad.x / magnitude, y: currentLoad.y / magnitude }
    : { x: 0, y: -1 };
  if (deformMetalBlock(contactMetalBlock, loadDirection)) deformationFrames++;
}
assert.equal(liquidContactDetected, true, 'liquid should signal the loaded metal body');
assert.equal(sideContactDetected, true, 'the liquid signal should come from the side');
assert.equal(structuralLoadDetected, true, 'the upper structure should apply a downward load');
assert.ok(deformationFrames > 0, 'structural load should produce permanent deformation');
const finalTop = Math.max(...contactMetalBlock.plasticVertices.map((vertex) => vertex[1]));
assert.ok(finalTop < 8, 'the upper surface should compress under structural load, not at the liquid contact side');
assert.ok(8 - finalTop >= 10, 'the loaded metal should visibly compress by at least 10px');

console.log(`Side liquid contact caused ${deformationFrames} load-directed dents; metal top compressed by ${(8 - finalTop).toFixed(1)}px.`);
