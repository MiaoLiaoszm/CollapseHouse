import assert from 'node:assert/strict';
import { World, Vec2, Box } from 'planck';
import {
  BOMB_R,
  MAX_BLAST_UPWARD_FACTOR,
  createRoomBombs,
  getExplosionImpulse,
} from './src/bomb.js';
import { BLOCK_HIT_SPEED_SQUARED } from './src/bird.js';
import {
  ensureUnsupportedBlocksFall,
  findUnsupportedBlocks,
  PPM,
  VIEW_TOP,
} from './src/building.js';
import { Particles } from './src/particles.js';

const world = new World(new Vec2(0, -9.8));
const floor = world.createBody({ type: 'static', position: new Vec2(3.75, 0) });
floor.createFixture({ shape: Box(8.5, 0.5) });

const bombRoom = [
  { x: 112, y: 200 },
  { x: 120, y: 240 },
  { x: 128, y: 240 },
];
const liquidRoom = [{ x: 200, y: 200 }];
const rooms = [bombRoom, liquidRoom];
const originalRandom = Math.random;
let bombs;
try {
  Math.random = () => 0;
  bombs = createRoomBombs(world, rooms, 1);
} finally {
  Math.random = originalRandom;
}

assert.equal(bombs.length, 1);
assert.equal(BOMB_R, 5.5);
assert.equal(rooms.length, 1);
assert.equal(rooms[0], liquidRoom, 'the bomb room must not be reused for liquid');
assert.equal(bombs[0].body.getPosition().x * PPM, 120);
assert.equal((VIEW_TOP - bombs[0].body.getPosition().y) * PPM, 240);

const horizontalBlastImpulse = getExplosionImpulse(1, 0, 1, 7, 1);
assert.equal(horizontalBlastImpulse.y, 0, 'a horizontal blast should not push upward');
const upwardBlastImpulse = getExplosionImpulse(0, 1, 1, 7, 1);
assert.equal(upwardBlastImpulse.y, 7 * MAX_BLAST_UPWARD_FACTOR);

let fallingBrick;
let crushSpeedSquared = 0;
world.on('post-solve', (contact) => {
  const bodyA = contact.getFixtureA().getBody();
  const bodyB = contact.getFixtureB().getBody();
  if (!fallingBrick) return;
  const isBombBrickContact =
    (bodyA === bombs[0].body && bodyB === fallingBrick) ||
    (bodyB === bombs[0].body && bodyA === fallingBrick);
  if (!isBombBrickContact) return;

  const velocity = fallingBrick.getLinearVelocity();
  crushSpeedSquared = Math.max(
    crushSpeedSquared,
    velocity.x * velocity.x + velocity.y * velocity.y
  );
});

for (let i = 0; i < 180; i++) world.step(1 / 60, 8, 4);

const settledY = bombs[0].body.getPosition().y;
assert.ok(
  Math.abs(settledY - (0.5 + BOMB_R / PPM)) < 0.04,
  'the bomb should fall onto and rest on the floor'
);
assert.ok(bombs[0].body.getContactList()?.contact.isTouching(), 'the bomb should be supported by the floor');

const blastBody = world.createBody({ type: 'dynamic', position: new Vec2(6, 1.5) });
blastBody.createFixture({ shape: Box(0.25, 0.125), density: 0.5 });
blastBody.applyLinearImpulse(
  getExplosionImpulse(0, 1, 1, 7, blastBody.getMass()),
  blastBody.getPosition(),
  true
);
world.step(1 / 60, 8, 4);
assert.equal(
  findUnsupportedBlocks(world, [{ body: blastBody }]).length,
  1,
  'support checks should detect a body while it is airborne after a blast'
);
for (let i = 0; i < 180; i++) world.step(1 / 60, 8, 4);
assert.ok(
  blastBody.getContactList()?.contact.isTouching(),
  'a body moved upward by the blast should return to ground support'
);
assert.deepEqual(
  findUnsupportedBlocks(world, [{ body: blastBody }]),
  [],
  'support checks should recognize an exploded body after it lands'
);

const temporaryShelf = world.createBody({
  type: 'static',
  position: new Vec2(7, 1),
});
temporaryShelf.createFixture({ shape: Box(0.5, 0.1) });
const unsupportedBody = world.createBody({
  type: 'dynamic',
  position: new Vec2(7, 1.225),
});
unsupportedBody.createFixture({ shape: Box(0.25, 0.125), density: 0.5 });
world.step(1 / 60, 8, 4);
world.destroyBody(temporaryShelf);
unsupportedBody.setLinearVelocity(Vec2(0, 0));
unsupportedBody.setAwake(false);
assert.equal(
  ensureUnsupportedBlocksFall(world, [{ body: unsupportedBody }]).length,
  1
);
assert.ok(
  unsupportedBody.getLinearVelocity().y < 0,
  'an unsupported sleeping body should receive downward speed immediately'
);
assert.ok(unsupportedBody.isAwake(), 'an unsupported body should wake immediately');

unsupportedBody.setLinearVelocity(Vec2(0, 3));
ensureUnsupportedBlocksFall(world, [{ body: unsupportedBody }]);
assert.equal(
  unsupportedBody.getLinearVelocity().y,
  3,
  'support checks must preserve existing blast velocity'
);

fallingBrick = world.createBody({ type: 'dynamic', position: new Vec2(3.75, 1.8) });
fallingBrick.createFixture({ shape: Box(0.25, 0.125), density: 0.5 });
for (let i = 0; i < 180; i++) world.step(1 / 60, 8, 4);
assert.ok(
  crushSpeedSquared >= BLOCK_HIT_SPEED_SQUARED,
  'a moving brick should meet the same hit threshold used for bird collisions'
);

const particles = new Particles();
particles.spawnBombBlast(120, 80, 96);
assert.ok(particles.smoke.length > 0, 'a bomb blast should create smoke');
assert.ok(particles.smoke.every((puff) => ['#ffffff', '#f2f2f2', '#dedede', '#e8e8e8'].includes(puff.color)));
assert.equal(particles.rings.length, 0, 'a bomb blast should not create a ring');
assert.equal(particles.flash, 0, 'a bomb blast should not create a fire flash');
const puff = particles.smoke[0];
const initialY = puff.y;
particles.update(0.1);
assert.ok(puff.y < initialY, 'white smoke should rise');
particles.update(2);
assert.equal(particles.smoke.length, 0);

const emberParticles = new Particles();
emberParticles.spawnEmber();
const ember = emberParticles.embers[0];
const initialEmberY = ember.y;
emberParticles.update(0.1);
assert.ok(ember.y > initialEmberY, 'embers should fall through the scene');
assert.equal(ember.previousY, initialEmberY, 'embers should retain their previous position for collision checks');

const ashParticles = new Particles();
ashParticles.spawnCharredBlock(120, 80, { w: 32, h: 16 });
assert.ok(ashParticles.chips.length >= 14, 'charred blocks should break into black powder');
assert.ok(
  ashParticles.chips.every((chip) => ['#090a0a', '#151718', '#242729'].includes(chip.color)),
  'charred block fragments should remain black'
);

console.log('Bomb, ember, and charred-block effects passed.');
