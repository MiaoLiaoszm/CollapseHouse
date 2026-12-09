import assert from 'node:assert/strict';
import { World, Vec2, Box } from 'planck';
import { BOMB_R, createRoomBombs } from './src/bomb.js';
import { PPM, VIEW_TOP } from './src/building.js';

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

for (let i = 0; i < 180; i++) world.step(1 / 60, 8, 4);

const settledY = bombs[0].body.getPosition().y;
assert.ok(
  Math.abs(settledY - (0.5 + BOMB_R / PPM)) < 0.04,
  'the bomb should fall onto and rest on the floor'
);
assert.ok(bombs[0].body.getContactList()?.contact.isTouching(), 'the bomb should be supported by the floor');

console.log('Bomb generation and settling checks passed.');
