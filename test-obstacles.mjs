import assert from 'node:assert/strict';
import { Box, World, Vec2 } from 'planck';
import { PPM, VIEW_TOP } from './src/building.js';
import { createRoomObstacles } from './src/obstacles.js';

const world = new World(new Vec2(0, -9.8));
const rigidBody = world.createBody({
  type: 'dynamic',
  position: new Vec2(120 / PPM, VIEW_TOP - 120 / PPM),
});
rigidBody.createFixture({ shape: Box(0.5, 0.25), density: 1 });
rigidBody.setAngle(Math.PI / 4);
const rigidBlock = { body: rigidBody, w: 32, h: 16 };
const originalRandom = Math.random;

function createWithRandom(values, room, solidBlocks) {
  let index = 0;
  Math.random = () => values[index++] || 0;
  try {
    return createRoomObstacles(world, [room], solidBlocks);
  } finally {
    Math.random = originalRandom;
  }
}

const overlapping = createWithRandom([0, 0, 0], [{ x: 142, y: 120 }], [rigidBlock]);
assert.equal(overlapping.length, 0, 'elastic obstacles must avoid rotated rigid blocks');

const polygon = createWithRandom([0, 0, 0], [{ x: 220, y: 120 }], [rigidBlock]);
assert.equal(polygon.length, 1);
assert.equal(polygon[0].w, 10, 'polygon obstacles should retain their original visual size');
assert.equal(polygon[0].h, 10, 'polygon obstacles should retain their original visual size');

const circle = createWithRandom([0, 0, 0.6], [{ x: 300, y: 120 }], [rigidBlock]);
assert.equal(circle.length, 1);
assert.equal(circle[0].radius, 5.5, 'circular obstacles should retain their original visual size');

console.log('Elastic obstacle sizes and rigid-body clearance passed.');
