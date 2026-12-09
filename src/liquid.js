import { Circle, Vec2 } from 'planck';
import { PPM, VIEW_TOP } from './building.js';

const PARTICLE_RADIUS = 1.15;
const PARTICLE_OFFSETS = [-3, -1, 1, 3];

export function createRoomLiquid(world, room) {
  const liquid = [];

  for (const spot of room) {
    for (const offsetX of PARTICLE_OFFSETS) {
      for (const offsetY of PARTICLE_OFFSETS) {
        const x = spot.x + offsetX;
        const y = spot.y + offsetY;
        const body = world.createBody({
          type: 'dynamic',
          position: new Vec2(x / PPM, VIEW_TOP - y / PPM),
          linearDamping: 0.005,
          awake: true,
          allowSleep: true,
        });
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
