import { v4 as uuid } from 'uuid';
import {
  FloorPlan,
  WallSegment,
  Room,
  Measurement,
  BoundingBox2,
} from '../core/types';
import { ManualDimensionInputSchema } from '../core/validation';
import { toMetres, areaSqM } from '../core/units';
import { SpatialEventBus } from '../core/events';

export interface ManualRoomInput {
  name: string;
  width: Measurement;
  length: Measurement;
  ceilingHeight: Measurement;
  wallThickness?: Measurement;
}

export interface ManualDimensionInput {
  rooms: ManualRoomInput[];
}

const DEFAULT_WALL_THICKNESS: Measurement = {
  value: 0.15,
  unit: 'm',
  confidence: 0.9,
};

/**
 * Converts manually entered room dimensions into a FloorPlan.
 *
 * Rooms are laid out in a linear arrangement. Each room becomes
 * a rectangular region with four wall segments.
 */
export function buildFloorPlanFromManualInput(
  input: ManualDimensionInput,
  planName: string,
  bus?: SpatialEventBus,
): FloorPlan {
  // Validate input
  ManualDimensionInputSchema.parse(input);

  bus?.emit('ingestion:started', 'manual');

  const walls: WallSegment[] = [];
  const rooms: Room[] = [];
  let xOffset = 0;

  for (const roomInput of input.rooms) {
    const width = toMetres(roomInput.width);
    const length = toMetres(roomInput.length);
    const thickness = roomInput.wallThickness ?? DEFAULT_WALL_THICKNESS;

    const roomWallIds: string[] = [];

    // Four walls: bottom, right, top, left
    const corners = [
      { start: { x: xOffset, y: 0 }, end: { x: xOffset + width, y: 0 } },
      { start: { x: xOffset + width, y: 0 }, end: { x: xOffset + width, y: length } },
      { start: { x: xOffset + width, y: length }, end: { x: xOffset, y: length } },
      { start: { x: xOffset, y: length }, end: { x: xOffset, y: 0 } },
    ];

    const wallLengths = [width, length, width, length];

    for (let i = 0; i < corners.length; i++) {
      const wallId = uuid();
      roomWallIds.push(wallId);

      walls.push({
        id: wallId,
        start: corners[i].start,
        end: corners[i].end,
        dimensions: {
          length: { value: wallLengths[i], unit: 'm', confidence: 1.0 },
          height: roomInput.ceilingHeight,
          thickness,
        },
        openings: [],
      });
    }

    rooms.push({
      id: uuid(),
      name: roomInput.name,
      walls: roomWallIds,
      floorArea: areaSqM(roomInput.width, roomInput.length),
      ceilingHeight: roomInput.ceilingHeight,
    });

    xOffset += width + toMetres(thickness);
  }

  const bounds: BoundingBox2 = computeManualBounds(walls);

  const floorPlan: FloorPlan = {
    id: uuid(),
    name: planName,
    sourceType: 'manual',
    rooms,
    walls,
    bounds,
    scale: 1,
    metadata: {
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };

  bus?.emit('ingestion:complete', floorPlan.id);
  return floorPlan;
}

function computeManualBounds(walls: WallSegment[]): BoundingBox2 {
  if (walls.length === 0) {
    return { min: { x: 0, y: 0 }, max: { x: 0, y: 0 } };
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const w of walls) {
    minX = Math.min(minX, w.start.x, w.end.x);
    minY = Math.min(minY, w.start.y, w.end.y);
    maxX = Math.max(maxX, w.start.x, w.end.x);
    maxY = Math.max(maxY, w.start.y, w.end.y);
  }
  return { min: { x: minX, y: minY }, max: { x: maxX, y: maxY } };
}
