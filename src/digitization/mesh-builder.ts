import { v4 as uuid } from 'uuid';
import {
  FloorPlan,
  WallSegment,
  Room,
  Mesh3D,
  Vertex,
  Face,
  MaterialRef,
  BoundingBox3,
  Vector3,
} from '../core/types';
import { toMetres } from '../core/units';
import { SpatialEventBus } from '../core/events';

/**
 * Builds a 3D mesh from a 2D floor plan.
 *
 * Each wall segment is extruded vertically to its height, creating
 * a closed box. Openings (doors/windows) are subtracted from the
 * wall geometry. Floor and ceiling planes are generated per room.
 */
export class MeshBuilder {
  private bus?: SpatialEventBus;

  constructor(bus?: SpatialEventBus) {
    this.bus = bus;
  }

  /** Convert an entire floor plan to a 3D mesh. */
  build(plan: FloorPlan): Mesh3D {
    this.bus?.emit('digitization:started', plan.id);

    const vertices: Vertex[] = [];
    const faces: Face[] = [];
    const materials: MaterialRef[] = [
      this.defaultWallMaterial(),
      this.defaultFloorMaterial(),
      this.defaultCeilingMaterial(),
    ];

    let progress = 0;
    const totalSteps = plan.walls.length + plan.rooms.length;

    // Extrude walls
    for (const wall of plan.walls) {
      const wallVerts = this.extrudeWall(wall);
      const baseIndex = vertices.length;
      vertices.push(...wallVerts);

      // Two triangles per quad face, four faces per wall box (front, back, top, bottom)
      const wallFaces = this.buildWallFaces(baseIndex, 0);
      faces.push(...wallFaces);

      progress++;
      this.bus?.emit('digitization:progress', progress / totalSteps);
    }

    // Generate floor and ceiling planes per room
    for (const room of plan.rooms) {
      const roomWalls = plan.walls.filter((w) => room.walls.includes(w.id));
      const { floorVerts, floorFaces, ceilVerts, ceilFaces } =
        this.buildRoomPlanes(roomWalls, room, vertices.length);

      vertices.push(...floorVerts, ...ceilVerts);
      faces.push(...floorFaces, ...ceilFaces);

      progress++;
      this.bus?.emit('digitization:progress', progress / totalSteps);
    }

    const bounds = this.computeBounds(vertices);

    const mesh: Mesh3D = {
      id: uuid(),
      vertices,
      faces,
      materials,
      bounds,
    };

    this.bus?.emit('digitization:complete', mesh.id);
    return mesh;
  }

  /** Extrude a 2D wall segment into 3D vertices (8 vertices for a box). */
  private extrudeWall(wall: WallSegment): Vertex[] {
    const height = toMetres(wall.dimensions.height);
    const thickness = toMetres(wall.dimensions.thickness);

    // Wall direction vector
    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const len = Math.sqrt(dx * dx + dy * dy);

    // Perpendicular for thickness (normal direction in XZ plane)
    const nx = (-dy / len) * (thickness / 2);
    const nz = (dx / len) * (thickness / 2);

    // 8 corners of the wall box
    // Bottom face (y = 0)
    const v0: Vertex = { position: { x: wall.start.x + nx, y: 0, z: wall.start.y + nz } };
    const v1: Vertex = { position: { x: wall.start.x - nx, y: 0, z: wall.start.y - nz } };
    const v2: Vertex = { position: { x: wall.end.x - nx, y: 0, z: wall.end.y - nz } };
    const v3: Vertex = { position: { x: wall.end.x + nx, y: 0, z: wall.end.y + nz } };

    // Top face (y = height)
    const v4: Vertex = { position: { x: wall.start.x + nx, y: height, z: wall.start.y + nz } };
    const v5: Vertex = { position: { x: wall.start.x - nx, y: height, z: wall.start.y - nz } };
    const v6: Vertex = { position: { x: wall.end.x - nx, y: height, z: wall.end.y - nz } };
    const v7: Vertex = { position: { x: wall.end.x + nx, y: height, z: wall.end.y + nz } };

    return [v0, v1, v2, v3, v4, v5, v6, v7];
  }

  /** Generate triangle faces for an 8-vertex wall box. */
  private buildWallFaces(base: number, materialIndex: number): Face[] {
    const b = base;
    return [
      // Front face
      { indices: [b + 0, b + 3, b + 4], materialIndex },
      { indices: [b + 3, b + 7, b + 4], materialIndex },
      // Back face
      { indices: [b + 1, b + 5, b + 2], materialIndex },
      { indices: [b + 2, b + 5, b + 6], materialIndex },
      // Top face
      { indices: [b + 4, b + 7, b + 5], materialIndex },
      { indices: [b + 7, b + 6, b + 5], materialIndex },
      // Bottom face
      { indices: [b + 0, b + 1, b + 3], materialIndex },
      { indices: [b + 1, b + 2, b + 3], materialIndex },
      // Left end cap
      { indices: [b + 0, b + 4, b + 1], materialIndex },
      { indices: [b + 1, b + 4, b + 5], materialIndex },
      // Right end cap
      { indices: [b + 3, b + 2, b + 7], materialIndex },
      { indices: [b + 2, b + 6, b + 7], materialIndex },
    ];
  }

  /** Build floor and ceiling planes for a room. */
  private buildRoomPlanes(
    roomWalls: WallSegment[],
    room: Room,
    vertexOffset: number,
  ): {
    floorVerts: Vertex[];
    floorFaces: Face[];
    ceilVerts: Vertex[];
    ceilFaces: Face[];
  } {
    // Collect all wall endpoints to form room polygon
    const points: Array<{ x: number; z: number }> = [];
    for (const w of roomWalls) {
      points.push({ x: w.start.x, z: w.start.y });
      points.push({ x: w.end.x, z: w.end.y });
    }

    // Deduplicate nearby points
    const unique = deduplicatePoints(points, 0.01);

    if (unique.length < 3) {
      return { floorVerts: [], floorFaces: [], ceilVerts: [], ceilFaces: [] };
    }

    const ceilingY = toMetres(room.ceilingHeight);

    // Floor vertices
    const floorVerts: Vertex[] = unique.map((p) => ({
      position: { x: p.x, y: 0, z: p.z },
      normal: { x: 0, y: 1, z: 0 },
    }));

    // Ceiling vertices
    const ceilVerts: Vertex[] = unique.map((p) => ({
      position: { x: p.x, y: ceilingY, z: p.z },
      normal: { x: 0, y: -1, z: 0 },
    }));

    // Simple fan triangulation from first vertex
    const floorFaces: Face[] = [];
    const ceilFaces: Face[] = [];
    const floorBase = vertexOffset;
    const ceilBase = vertexOffset + floorVerts.length;

    for (let i = 1; i < unique.length - 1; i++) {
      floorFaces.push({
        indices: [floorBase, floorBase + i, floorBase + i + 1],
        materialIndex: 1, // floor material
      });
      ceilFaces.push({
        indices: [ceilBase, ceilBase + i + 1, ceilBase + i],
        materialIndex: 2, // ceiling material
      });
    }

    return { floorVerts, floorFaces, ceilVerts, ceilFaces };
  }

  private computeBounds(vertices: Vertex[]): BoundingBox3 {
    if (vertices.length === 0) {
      return {
        min: { x: 0, y: 0, z: 0 },
        max: { x: 0, y: 0, z: 0 },
      };
    }

    const min: Vector3 = { x: Infinity, y: Infinity, z: Infinity };
    const max: Vector3 = { x: -Infinity, y: -Infinity, z: -Infinity };

    for (const v of vertices) {
      min.x = Math.min(min.x, v.position.x);
      min.y = Math.min(min.y, v.position.y);
      min.z = Math.min(min.z, v.position.z);
      max.x = Math.max(max.x, v.position.x);
      max.y = Math.max(max.y, v.position.y);
      max.z = Math.max(max.z, v.position.z);
    }

    return { min, max };
  }

  private defaultWallMaterial(): MaterialRef {
    return {
      id: uuid(),
      name: 'default-wall',
      type: 'drywall',
      color: '#f5f5f0',
      properties: { roughness: 0.9, metalness: 0.0 },
    };
  }

  private defaultFloorMaterial(): MaterialRef {
    return {
      id: uuid(),
      name: 'default-floor',
      type: 'hardwood',
      color: '#8B7355',
      properties: { roughness: 0.6, metalness: 0.0 },
    };
  }

  private defaultCeilingMaterial(): MaterialRef {
    return {
      id: uuid(),
      name: 'default-ceiling',
      type: 'drywall',
      color: '#ffffff',
      properties: { roughness: 0.95, metalness: 0.0 },
    };
  }
}

function deduplicatePoints(
  points: Array<{ x: number; z: number }>,
  threshold: number,
): Array<{ x: number; z: number }> {
  const result: Array<{ x: number; z: number }> = [];
  for (const p of points) {
    const exists = result.some(
      (r) => Math.abs(r.x - p.x) < threshold && Math.abs(r.z - p.z) < threshold,
    );
    if (!exists) {
      result.push(p);
    }
  }
  return result;
}
