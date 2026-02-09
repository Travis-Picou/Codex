/**
 * Core type definitions for the Spatial Data 3D System.
 *
 * These types represent the fundamental spatial primitives,
 * measurement units, and structural elements used throughout
 * the system.
 */

// ── Primitives ──────────────────────────────────────────────

export interface Vector2 {
  x: number;
  y: number;
}

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface BoundingBox3 {
  min: Vector3;
  max: Vector3;
}

export interface BoundingBox2 {
  min: Vector2;
  max: Vector2;
}

// ── Units & Measurements ────────────────────────────────────

export type LengthUnit = 'mm' | 'cm' | 'm' | 'in' | 'ft';

export interface Measurement {
  value: number;
  unit: LengthUnit;
  confidence: number; // 0–1 representing extraction confidence
}

export interface WallDimensions {
  length: Measurement;
  height: Measurement;
  thickness: Measurement;
}

// ── Structural Elements ─────────────────────────────────────

export interface WallSegment {
  id: string;
  start: Vector2;
  end: Vector2;
  dimensions: WallDimensions;
  openings: Opening[];
  material?: string;
}

export type OpeningKind = 'door' | 'window' | 'archway' | 'pass-through';

export interface Opening {
  id: string;
  kind: OpeningKind;
  position: Vector2; // offset along wall
  width: Measurement;
  height: Measurement;
  sillHeight?: Measurement; // distance from floor to bottom of opening
}

export interface Room {
  id: string;
  name: string;
  walls: string[]; // WallSegment ids
  floorArea: number; // square metres
  ceilingHeight: Measurement;
  zone?: ZoneType;
}

// ── Floor Plan ──────────────────────────────────────────────

export interface FloorPlan {
  id: string;
  name: string;
  sourceType: InputSourceType;
  rooms: Room[];
  walls: WallSegment[];
  bounds: BoundingBox2;
  scale: number; // pixels-per-metre (for raster sources)
  metadata: FloorPlanMetadata;
}

export interface FloorPlanMetadata {
  createdAt: Date;
  updatedAt: Date;
  sourceFile?: string;
  accuracyDelta?: number; // percentage variance from physical
}

// ── Input Sources ───────────────────────────────────────────

export type InputSourceType = 'pdf' | 'video' | 'manual' | 'iot-scan';

export interface InputSource {
  type: InputSourceType;
  uri: string;
  metadata: Record<string, unknown>;
}

// ── 3D Mesh ─────────────────────────────────────────────────

export interface Vertex {
  position: Vector3;
  normal?: Vector3;
  uv?: Vector2;
}

export interface Face {
  indices: [number, number, number];
  materialIndex?: number;
}

export interface Mesh3D {
  id: string;
  vertices: Vertex[];
  faces: Face[];
  materials: MaterialRef[];
  bounds: BoundingBox3;
}

export interface MaterialRef {
  id: string;
  name: string;
  type: MaterialType;
  textureUri?: string;
  color?: string; // hex
  properties: Record<string, number>; // roughness, metalness, etc.
}

export type MaterialType =
  | 'marble-brick'
  | 'persian-tile'
  | 'hardwood'
  | 'carpet'
  | 'drywall'
  | 'concrete'
  | 'glass'
  | 'metal'
  | 'custom';

// ── Zones ───────────────────────────────────────────────────

export type ZoneType =
  | 'high-performance'
  | 'mindfulness'
  | 'recovery'
  | 'social'
  | 'utility'
  | 'transition';

export interface ZoneAssignment {
  roomId: string;
  zone: ZoneType;
  score: number; // 0–1 suitability score
  rationale: string;
}

// ── Furniture & Placement ───────────────────────────────────

export interface FurnitureItem {
  id: string;
  name: string;
  dimensions: Vector3; // width, depth, height
  category: string;
  sku?: string; // retailer SKU
  price?: number;
  retailer?: 'lowes' | 'home-depot' | 'custom';
}

export interface PlacementSuggestion {
  furnitureId: string;
  roomId: string;
  position: Vector3;
  rotation: Quaternion;
  score: number;
  rationale: string;
}

// ── Project ─────────────────────────────────────────────────

export type ProjectPhase = 'mvp' | 'growth' | 'scale';

export interface Project {
  id: string;
  name: string;
  phase: ProjectPhase;
  floorPlans: FloorPlan[];
  createdAt: Date;
  updatedAt: Date;
}
