import { v4 as uuid } from 'uuid';
import {
  FloorPlan,
  WallSegment,
  Room,
  Vector2,
  Vector3,
  Measurement,
  BoundingBox2,
} from '../core/types';
import { SpatialEventBus } from '../core/events';

/** A single frame extracted from a walkthrough video. */
export interface VideoFrame {
  timestamp: number; // seconds
  imageData: Buffer;
  cameraPosition?: Vector3;
  cameraRotation?: { pitch: number; yaw: number; roll: number };
}

/** Depth estimation result for a single frame. */
export interface DepthMap {
  frameTimestamp: number;
  width: number;
  height: number;
  data: Float32Array; // depth values in metres
}

/** Point cloud generated from video frames. */
export interface PointCloud {
  points: Vector3[];
  colors?: Array<{ r: number; g: number; b: number }>;
  normals?: Vector3[];
}

/**
 * Configuration for video processing pipeline.
 */
export interface VideoProcessorConfig {
  frameInterval: number; // extract every N seconds
  depthModel: 'monocular-midas' | 'stereo' | 'lidar-assisted';
  maxFrames: number;
  targetResolution: { width: number; height: number };
}

const DEFAULT_CONFIG: VideoProcessorConfig = {
  frameInterval: 0.5,
  depthModel: 'monocular-midas',
  maxFrames: 500,
  targetResolution: { width: 640, height: 480 },
};

/**
 * Processes a walkthrough video into spatial data.
 *
 * Pipeline:
 *   1. Extract key frames at configured interval
 *   2. Run monocular depth estimation on each frame
 *   3. Build point cloud via structure-from-motion
 *   4. Segment point cloud into walls / floors / ceilings
 *   5. Generate floor plan from segmented geometry
 */
export class VideoProcessor {
  private config: VideoProcessorConfig;
  private bus?: SpatialEventBus;

  constructor(config: Partial<VideoProcessorConfig> = {}, bus?: SpatialEventBus) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.bus = bus;
  }

  /** Extract key frames from video buffer. */
  async extractFrames(videoBuffer: Buffer): Promise<VideoFrame[]> {
    this.bus?.emit('ingestion:started', 'video');
    this.bus?.emit('ingestion:progress', 0.1);

    // Frame extraction would use ffmpeg in production.
    // This provides the structural contract.
    const estimatedDuration = videoBuffer.length / (1024 * 1024 * 2); // rough estimate
    const frameCount = Math.min(
      Math.floor(estimatedDuration / this.config.frameInterval),
      this.config.maxFrames,
    );

    const frames: VideoFrame[] = [];
    for (let i = 0; i < frameCount; i++) {
      frames.push({
        timestamp: i * this.config.frameInterval,
        imageData: Buffer.alloc(0), // placeholder for actual frame data
      });
    }

    this.bus?.emit('ingestion:progress', 0.3);
    return frames;
  }

  /** Estimate depth maps for extracted frames. */
  async estimateDepth(frames: VideoFrame[]): Promise<DepthMap[]> {
    this.bus?.emit('ingestion:progress', 0.4);

    const depthMaps: DepthMap[] = frames.map((frame) => ({
      frameTimestamp: frame.timestamp,
      width: this.config.targetResolution.width,
      height: this.config.targetResolution.height,
      data: new Float32Array(
        this.config.targetResolution.width * this.config.targetResolution.height,
      ),
    }));

    this.bus?.emit('ingestion:progress', 0.6);
    return depthMaps;
  }

  /** Build point cloud from frames and depth maps. */
  async buildPointCloud(
    frames: VideoFrame[],
    depthMaps: DepthMap[],
  ): Promise<PointCloud> {
    this.bus?.emit('ingestion:progress', 0.7);

    const points: Vector3[] = [];

    for (const dm of depthMaps) {
      for (let y = 0; y < dm.height; y += 4) {
        for (let x = 0; x < dm.width; x += 4) {
          const depth = dm.data[y * dm.width + x];
          if (depth > 0 && depth < 10) {
            points.push({
              x: ((x - dm.width / 2) * depth) / dm.width,
              y: ((y - dm.height / 2) * depth) / dm.height,
              z: depth,
            });
          }
        }
      }
    }

    this.bus?.emit('ingestion:progress', 0.85);
    return { points };
  }

  /** Segment a point cloud into planes (walls, floor, ceiling). */
  segmentPlanes(cloud: PointCloud): {
    walls: Array<{ points: Vector3[]; normal: Vector3 }>;
    floor: Vector3[];
    ceiling: Vector3[];
  } {
    const walls: Array<{ points: Vector3[]; normal: Vector3 }> = [];
    const floor: Vector3[] = [];
    const ceiling: Vector3[] = [];

    // Simple height-based segmentation
    const minY = Math.min(...cloud.points.map((p) => p.y));
    const maxY = Math.max(...cloud.points.map((p) => p.y));
    const floorThreshold = minY + (maxY - minY) * 0.1;
    const ceilingThreshold = maxY - (maxY - minY) * 0.1;

    for (const point of cloud.points) {
      if (point.y <= floorThreshold) {
        floor.push(point);
      } else if (point.y >= ceilingThreshold) {
        ceiling.push(point);
      } else {
        // Wall points collected for plane fitting
        if (walls.length === 0) {
          walls.push({ points: [], normal: { x: 0, y: 0, z: 1 } });
        }
        walls[walls.length - 1].points.push(point);
      }
    }

    return { walls, floor, ceiling };
  }

  /** Full pipeline: video buffer to floor plan. */
  async process(videoBuffer: Buffer, planName: string): Promise<FloorPlan> {
    const frames = await this.extractFrames(videoBuffer);
    const depthMaps = await this.estimateDepth(frames);
    const cloud = await this.buildPointCloud(frames, depthMaps);
    const segments = this.segmentPlanes(cloud);

    // Convert segmented walls to WallSegment structures
    const wallSegments: WallSegment[] = segments.walls.map((wall) => {
      const xs = wall.points.map((p) => p.x);
      const zs = wall.points.map((p) => p.z);

      return {
        id: uuid(),
        start: { x: Math.min(...xs), y: Math.min(...zs) },
        end: { x: Math.max(...xs), y: Math.max(...zs) },
        dimensions: {
          length: {
            value: Math.max(...xs) - Math.min(...xs),
            unit: 'm' as const,
            confidence: 0.6,
          },
          height: {
            value: Math.max(...wall.points.map((p) => p.y)) -
              Math.min(...wall.points.map((p) => p.y)),
            unit: 'm' as const,
            confidence: 0.6,
          },
          thickness: { value: 0.15, unit: 'm' as const, confidence: 0.4 },
        },
        openings: [],
      };
    });

    const floorPlan: FloorPlan = {
      id: uuid(),
      name: planName,
      sourceType: 'video',
      rooms: [],
      walls: wallSegments,
      bounds: computeBounds(wallSegments),
      scale: 1, // real-world metres
      metadata: {
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };

    this.bus?.emit('ingestion:complete', floorPlan.id);
    return floorPlan;
  }
}

function computeBounds(walls: WallSegment[]): BoundingBox2 {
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
