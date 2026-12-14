import assert from 'node:assert/strict';
import { Box, Circle, Vec2, World } from 'planck';
import { deformMetalBlock } from './src/building.js';

const world = new World(new Vec2(0, 0));
const body = world.createBody({ type: 'dynamic' });
body.createFixture({ shape: Box(0.5, 0.25), density: 1.9, friction: 0.42, restitution: 0.03 });
const block = { body, material: 'metal', shape: 'rect', w: 32, h: 16 };
const originalTop = body.getFixtureList().getAABB(0).upperBound.y;

assert.equal(deformMetalBlock(block, { x: 0, y: -1 }), true);
const firstDeformation = block.plasticVertices.map((vertex) => [...vertex]);
const deformedTop = body.getFixtureList().getAABB(0).upperBound.y;
assert.ok(deformedTop < originalTop, 'metal fixture should permanently dent on the contacted side');

world.step(1 / 60);
assert.deepEqual(block.plasticVertices, firstDeformation, 'deformation should not spring back');

for (let i = 0; i < 100; i++) deformMetalBlock(block, { x: 0, y: -1 });
assert.equal(deformMetalBlock(block, { x: 0, y: -1 }), false, 'deformation should have a safe limit');

for (const [shape, width, height] of [
  ['triangle', 32, 32],
  ['halfRound', 32, 16],
  ['trapezoid', 32, 16],
]) {
  const specialBody = world.createBody({ type: 'dynamic' });
  specialBody.createFixture({ shape: Box(width / 64, height / 64), density: 1.9 });
  assert.equal(deformMetalBlock({
    body: specialBody,
    material: 'metal',
    shape,
    w: width,
    h: height,
  }, { x: 0, y: -1 }), true, `${shape} metal should support permanent deformation`);
}

const woodBody = world.createBody({ type: 'dynamic' });
woodBody.createFixture({ shape: Box(0.5, 0.25), density: 0.52 });
const woodBlock = { body: woodBody, material: 'wood', shape: 'rect', w: 32, h: 16 };
assert.equal(deformMetalBlock(woodBlock, { x: 0, y: -1 }), false);

const contactWorld = new World(new Vec2(0, 0));
const contactMetalBody = contactWorld.createBody({ type: 'dynamic' });
contactMetalBody.createFixture({ shape: Box(0.5, 0.25), density: 1.9 });
const contactMetalBlock = {
  body: contactMetalBody,
  material: 'metal',
  shape: 'rect',
  w: 32,
  h: 16,
};
const liquidBody = contactWorld.createBody({
  type: 'dynamic',
  position: new Vec2(0.65, 0),
});
liquidBody.createFixture({ shape: Circle(0.15), density: 0.45, restitution: 0 });
liquidBody.setLinearVelocity(new Vec2(-1, 0));
let liquidContactDetected = false;
contactWorld.on('post-solve', (contact) => {
  const bodyA = contact.getFixtureA().getBody();
  const bodyB = contact.getFixtureB().getBody();
  if (bodyA !== contactMetalBody && bodyB !== contactMetalBody) return;
  const worldManifold = contact.getWorldManifold(null);
  if (!worldManifold) return;
  assert.ok(Math.abs(worldManifold.normal.x) > 0.9, 'liquid should touch the metal side');
  contactWorld.queueUpdate(() => {
    liquidContactDetected = deformMetalBlock(contactMetalBlock, { x: 0, y: -1 });
  });
});
contactWorld.step(1 / 60);
assert.equal(liquidContactDetected, true, 'liquid contact should permanently deform a metal body');
assert.ok(contactMetalBlock.plasticVertices[2][1] < 8, 'structural load direction, not liquid contact side, should determine the dent');

console.log('Liquid-induced metal deformation is permanent, bounded, and material-specific.');
