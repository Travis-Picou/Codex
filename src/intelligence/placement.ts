import { v4 as uuid } from 'uuid';
import {
  Room,
  FloorPlan,
  FurnitureItem,
  PlacementSuggestion,
  ZoneType,
  Vector3,
  Quaternion,
} from '../core/types';

/** Recommended furniture sets per zone type. */
const ZONE_FURNITURE: Record<ZoneType, string[]> = {
  'high-performance': ['desk', 'ergonomic-chair', 'monitor-stand', 'bookshelf', 'task-lamp'],
  mindfulness: ['meditation-cushion', 'floor-mat', 'incense-holder', 'low-shelf'],
  recovery: ['bed-frame', 'nightstand', 'dresser', 'reading-lamp', 'wardrobe'],
  social: ['sofa', 'coffee-table', 'armchair', 'tv-stand', 'side-table', 'rug'],
  utility: ['cabinet', 'counter', 'sink-unit', 'appliance-space'],
  transition: ['console-table', 'coat-rack', 'mirror', 'bench'],
};

/** Default furniture dimensions (width, depth, height in metres). */
const DEFAULT_DIMENSIONS: Record<string, Vector3> = {
  desk: { x: 1.5, y: 0.6, z: 0.75 },
  'ergonomic-chair': { x: 0.65, y: 0.65, z: 1.2 },
  'monitor-stand': { x: 0.6, y: 0.3, z: 0.15 },
  bookshelf: { x: 0.8, y: 0.3, z: 1.8 },
  'task-lamp': { x: 0.2, y: 0.2, z: 0.5 },
  'meditation-cushion': { x: 0.5, y: 0.5, z: 0.15 },
  'floor-mat': { x: 1.8, y: 0.6, z: 0.02 },
  'incense-holder': { x: 0.1, y: 0.1, z: 0.25 },
  'low-shelf': { x: 1.0, y: 0.35, z: 0.6 },
  'bed-frame': { x: 1.6, y: 2.0, z: 0.5 },
  nightstand: { x: 0.5, y: 0.4, z: 0.55 },
  dresser: { x: 1.2, y: 0.5, z: 0.8 },
  'reading-lamp': { x: 0.3, y: 0.3, z: 1.4 },
  wardrobe: { x: 1.8, y: 0.6, z: 2.0 },
  sofa: { x: 2.2, y: 0.9, z: 0.85 },
  'coffee-table': { x: 1.2, y: 0.6, z: 0.45 },
  armchair: { x: 0.85, y: 0.85, z: 0.9 },
  'tv-stand': { x: 1.5, y: 0.4, z: 0.5 },
  'side-table': { x: 0.5, y: 0.5, z: 0.55 },
  rug: { x: 2.5, y: 1.7, z: 0.02 },
  cabinet: { x: 0.6, y: 0.6, z: 0.9 },
  counter: { x: 2.0, y: 0.6, z: 0.9 },
  'sink-unit': { x: 0.8, y: 0.6, z: 0.9 },
  'appliance-space': { x: 0.6, y: 0.6, z: 0.9 },
  'console-table': { x: 1.2, y: 0.35, z: 0.8 },
  'coat-rack': { x: 0.4, y: 0.4, z: 1.8 },
  mirror: { x: 0.6, y: 0.05, z: 1.2 },
  bench: { x: 1.0, y: 0.4, z: 0.45 },
};

const IDENTITY_ROTATION: Quaternion = { x: 0, y: 0, z: 0, w: 1 };

/**
 * Generates furniture placement suggestions for rooms in a floor plan.
 *
 * For each room with a zone assignment, selects appropriate furniture
 * and places items along walls or in the center based on item type.
 */
export function suggestPlacements(
  plan: FloorPlan,
  zoneMap: Map<string, ZoneType>,
): PlacementSuggestion[] {
  const suggestions: PlacementSuggestion[] = [];

  for (const room of plan.rooms) {
    const zone = zoneMap.get(room.id) ?? room.zone;
    if (!zone) continue;

    const furnitureNames = ZONE_FURNITURE[zone] ?? [];
    const roomWalls = plan.walls.filter((w) => room.walls.includes(w.id));

    // Compute room center from wall midpoints
    const center = computeRoomCenter(roomWalls);

    let wallPlacementIndex = 0;

    for (const name of furnitureNames) {
      const dims = DEFAULT_DIMENSIONS[name] ?? { x: 0.5, y: 0.5, z: 0.5 };

      // Check if the item fits in the room
      if (dims.x * dims.y > room.floorArea * 0.4) continue;

      const item: FurnitureItem = {
        id: uuid(),
        name,
        dimensions: dims,
        category: zone,
      };

      // Alternate between wall placement and center placement
      const position = isWallItem(name)
        ? getWallPosition(roomWalls, wallPlacementIndex++, dims)
        : getCenterPosition(center, suggestions.length, dims);

      suggestions.push({
        furnitureId: item.id,
        roomId: room.id,
        position,
        rotation: IDENTITY_ROTATION,
        score: 0.7 + Math.random() * 0.3,
        rationale: `${name} placed in ${zone} zone (${room.name})`,
      });
    }
  }

  return suggestions;
}

function isWallItem(name: string): boolean {
  const wallItems = [
    'desk', 'bookshelf', 'dresser', 'wardrobe', 'tv-stand',
    'cabinet', 'counter', 'sink-unit', 'console-table', 'mirror',
  ];
  return wallItems.includes(name);
}

function computeRoomCenter(
  walls: Array<{ start: { x: number; y: number }; end: { x: number; y: number } }>,
): Vector3 {
  if (walls.length === 0) return { x: 0, y: 0, z: 0 };

  let sumX = 0, sumZ = 0, count = 0;
  for (const w of walls) {
    sumX += w.start.x + w.end.x;
    sumZ += w.start.y + w.end.y;
    count += 2;
  }
  return { x: sumX / count, y: 0, z: sumZ / count };
}

function getWallPosition(
  walls: Array<{ start: { x: number; y: number }; end: { x: number; y: number } }>,
  index: number,
  dims: Vector3,
): Vector3 {
  if (walls.length === 0) return { x: 0, y: 0, z: 0 };

  const wall = walls[index % walls.length];
  const midX = (wall.start.x + wall.end.x) / 2;
  const midZ = (wall.start.y + wall.end.y) / 2;

  return { x: midX, y: 0, z: midZ + dims.y / 2 };
}

function getCenterPosition(
  center: Vector3,
  offset: number,
  dims: Vector3,
): Vector3 {
  // Spiral outward from center for multiple center items
  const angle = offset * 0.8;
  const radius = 0.5 + offset * 0.3;
  return {
    x: center.x + Math.cos(angle) * radius,
    y: 0,
    z: center.z + Math.sin(angle) * radius,
  };
}
