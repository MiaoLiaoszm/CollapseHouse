import { Circle, Vec2 } from 'planck';
import { PPM, VIEW_TOP } from './building.js';

const PARTICLE_RADIUS = 1.15;
const PARTICLE_OFFSETS = [-2, 2];
const MAX_LIQUID_PARTICLES = 128;

export function createRoomLiquid(world, room) {
  const liquid = [];
  const spotsToFill = Math.min(room.length, MAX_LIQUID_PARTICLES / PARTICLE_OFFSETS.length ** 2);

  for (let i = 0; i < spotsToFill; i++) {
    const spot = room[Math.floor(i * room.length / spotsToFill)];
    // Break the repeated grid pattern so particles don't settle into rigid columns.
    const angle = ((spot.x * 13 + spot.y * 7) % 360) * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const offsetX of PARTICLE_OFFSETS) {
      for (const offsetY of PARTICLE_OFFSETS) {
        const rotatedOffsetX = offsetX * cos - offsetY * sin;
        const rotatedOffsetY = offsetX * sin + offsetY * cos;
        const x = spot.x + rotatedOffsetX;
        const y = spot.y + rotatedOffsetY;
        const body = world.createBody({
          type: 'dynamic',
          position: new Vec2(x / PPM, VIEW_TOP - y / PPM),
          linearDamping: 0.005,
          awake: true,
          allowSleep: false,
        });
        body.setLinearVelocity(new Vec2(-rotatedOffsetY * 0.04, rotatedOffsetX * 0.04));
        body.setGravityScale(1.8);
        body.createFixture({
          shape: Circle(PARTICLE_RADIUS / PPM),
          density: 0.45,
          friction: 0.001,
          restitution: 0,
        });
        liquid.push({ body, radius: PARTICLE_RADIUS, kind: 'liquid' });
      }
    }
  }

  return liquid;
}
