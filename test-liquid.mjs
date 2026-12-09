import assert from 'node:assert/strict';
import { World, Vec2 } from 'planck';
import { createRoomLiquid } from './src/liquid.js';

const world = new World(new Vec2(0, -9.8));
const typicalRoom = Array.from({ length: 24 }, (_, i) => ({
  x: 8 + (i % 6) * 8,
  y: 8 + Math.floor(i / 6) * 8,
}));
const typicalLiquid = createRoomLiquid(world, typicalRoom);
assert.equal(typicalLiquid.length, 96, 'a typical room should use four liquid bodies per sample');

const largeRoom = Array.from({ length: 100 }, (_, i) => ({
  x: 8 + (i % 10) * 8,
  y: 8 + Math.floor(i / 10) * 8,
}));
const largeLiquid = createRoomLiquid(world, largeRoom);
assert.equal(largeLiquid.length, 128, 'large rooms should cap liquid bodies at 128');

console.log('Liquid-body limits passed.');
