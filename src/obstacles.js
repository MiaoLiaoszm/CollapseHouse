import { Circle, Polygon, Vec2 } from 'planck';
import { PPM, VIEW_TOP } from './building.js';

export const OBSTACLE_CLEARANCE = 8;

const VARIANTS = [
  {
    kind: 'polygon',
    color: '#d8ad67',
    outline: '#835b36',
    vertices: [[-5, -2], [-3, -5], [2, -4], [5, -1], [4, 3], [0, 5], [-4, 3]],
  },
  {
    kind: 'polygon',
    color: '#83c4d2',
    outline: '#3c7180',
    vertices: [[-6, -1], [-3, -4], [0, -5], [4, -2], [6, 2], [2, 4], [-3, 3]],
  },
  {
    kind: 'polygon',
    color: '#bb9bd1',
    outline: '#715284',
    vertices: [[-4, -3], [-1, -5], [3, -4], [5, 0], [3, 4], [-2, 5], [-5, 1]],
  },
  {
    kind: 'circle',
    color: '#a8cf79',
    outline: '#58733e',
    radius: 5.5,
  },
  {
    kind: 'circle',
    color: '#e48b76',
    outline: '#874d42',
    radius: 4.5,
  },
];

function getDimensions(variant) {
  if (variant.kind === 'circle') {
    return { w: variant.radius * 2, h: variant.radius * 2 };
  }
  const xs = variant.vertices.map(([x]) => x);
  const ys = variant.vertices.map(([, y]) => y);
  return {
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
}

function overlapsPlacedObject(spot, dimensions, placed) {
  return placed.some((other) =>
    Math.abs(spot.x - other.x) < (dimensions.w + other.w) / 2 + 2 &&
    Math.abs(spot.y - other.y) < (dimensions.h + other.h) / 2 + 2
  );
}

function overlapsSolidObject(spot, dimensions, blocks) {
  return blocks.some((block) => {
    const position = block.body.getPosition();
    const angle = block.body.getAngle();
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    const width = block.w * cos + block.h * sin;
    const height = block.w * sin + block.h * cos;
    const centerX = position.x * PPM;
    const centerY = (VIEW_TOP - position.y) * PPM;
    return (
      Math.abs(spot.x - centerX) < (dimensions.w + width) / 2 + 2 &&
      Math.abs(spot.y - centerY) < (dimensions.h + height) / 2 + 2
    );
  });
}

function createObstacle(world, spot, variant, dimensions) {
  const body = world.createBody({
    type: 'dynamic',
    position: new Vec2(spot.x / PPM, VIEW_TOP - spot.y / PPM),
    linearDamping: 0.03,
    angularDamping: 0.08,
    awake: true,
    allowSleep: true,
  });
  const shape = variant.kind === 'circle'
    ? Circle(variant.radius / PPM)
    : Polygon(variant.vertices.map(([x, y]) => new Vec2(x / PPM, y / PPM)));
  body.createFixture({
    shape,
    density: 0.16,
    friction: 0.3,
    restitution: 0.68,
  });

  return {
    body,
    key: 'obstacle',
    w: dimensions.w,
    h: dimensions.h,
    shape: 'obstacle',
    obstacleKind: variant.kind,
    color: variant.color,
    outline: variant.outline,
    radius: variant.radius || null,
    vertices: variant.vertices || null,
    material: 'debris',
    tex: null,
    deco: null,
    flipX: false,
  };
}

export function createRoomObstacles(world, rooms, solidBlocks = []) {
  const obstacles = [];

  for (const room of rooms) {
    const candidates = room.slice();
    const placed = [];
    const count = 1 + Math.floor(Math.random() * 2);

    while (placed.length < count && candidates.length > 0) {
      const index = Math.floor(Math.random() * candidates.length);
      const spot = candidates.splice(index, 1)[0];
      const variant = VARIANTS[Math.floor(Math.random() * VARIANTS.length)];
      const dimensions = getDimensions(variant);
      if (
        overlapsPlacedObject(spot, dimensions, placed) ||
        overlapsSolidObject(spot, dimensions, solidBlocks)
      ) continue;

      obstacles.push(createObstacle(world, spot, variant, dimensions));
      placed.push({ x: spot.x, y: spot.y, ...dimensions });
    }
  }

  return obstacles;
}
