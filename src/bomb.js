import { Circle, Vec2 } from 'planck';
import { PPM, VIEW_TOP } from './building.js';

/* ────────────────  炸弹  ────────────────
 * 放置在封闭房间内的危险物品。
 * 每个房间最多一个炸弹；第1关只有1个炸弹房间，
 * 随着通关次数增加，炸弹房间数量逐步增多。
 * 被落下的方块砸中(压中)后立即爆炸，
 * 爆炸会毁坏周围方块并可能伤害小鸟。
 */

export const BOMB_R = 7; // 炸弹半径(像素)

/* 创建单个炸弹刚体(动态，可被落下的方块砸中/碰撞) */
export function createBomb(world, spot) {
  const body = world.createBody({
    type: 'dynamic',
    position: new Vec2(spot.x / PPM, VIEW_TOP - spot.y / PPM),
    linearDamping: 0.05,
    angularDamping: 0.1,
    awake: true,
    allowSleep: true,
  });
  body.createFixture({
    shape: Circle(BOMB_R / PPM),
    density: 0.6,
    friction: 0.4,
    restitution: 0.35,
  });

  return {
    body,
    key: 'bomb',
    w: BOMB_R * 2,
    h: BOMB_R * 2,
    shape: 'bomb',
    radius: BOMB_R,
    exploded: false,
  };
}

/* 在指定房间中随机放置炸弹，每个房间最多一个。
 * 会从 rooms 数组中移除已选中的房间，避免与鸟/液体/障碍物重复。
 * 返回炸弹列表。
 */
export function createRoomBombs(world, rooms, count) {
  const bombs = [];
  const available = rooms.slice();
  const n = Math.min(Math.max(0, count), available.length);
  for (let i = 0; i < n; i++) {
    const index = Math.floor(Math.random() * available.length);
    const room = available.splice(index, 1)[0];
    const spot = room[Math.floor(Math.random() * room.length)];
    bombs.push(createBomb(world, spot));
  }
  return bombs;
}