import { v4 as uuid } from 'uuid';
import { Mesh3D, MaterialRef, Vector3 } from '../core/types';
import { SpatialEventBus } from '../core/events';

/** Render configuration. */
export interface RenderConfig {
  width: number;
  height: number;
  samples: number; // ray-tracing samples per pixel
  ambientOcclusion: boolean;
  shadows: boolean;
  antiAliasing: boolean;
  backgroundColor: string;
}

/** Light source definition. */
export interface LightSource {
  type: 'directional' | 'point' | 'ambient' | 'spot';
  position?: Vector3;
  direction?: Vector3;
  color: string; // hex
  intensity: number;
  castShadow: boolean;
}

/** Camera definition. */
export interface Camera {
  position: Vector3;
  target: Vector3;
  fov: number; // field of view in degrees
  near: number;
  far: number;
}

/** Output of a render pass. */
export interface RenderOutput {
  id: string;
  width: number;
  height: number;
  format: 'png' | 'jpg' | 'exr';
  data: Buffer;
  renderTimeMs: number;
  camera: Camera;
}

/** Scene graph for rendering. */
export interface Scene {
  meshes: Mesh3D[];
  lights: LightSource[];
  camera: Camera;
  config: RenderConfig;
}

const DEFAULT_CONFIG: RenderConfig = {
  width: 1920,
  height: 1080,
  samples: 64,
  ambientOcclusion: true,
  shadows: true,
  antiAliasing: true,
  backgroundColor: '#e8e8e8',
};

const DEFAULT_LIGHTS: LightSource[] = [
  {
    type: 'directional',
    direction: { x: -0.5, y: -1, z: -0.3 },
    color: '#ffffff',
    intensity: 1.0,
    castShadow: true,
  },
  {
    type: 'ambient',
    color: '#404060',
    intensity: 0.3,
    castShadow: false,
  },
  {
    type: 'point',
    position: { x: 0, y: 3, z: 0 },
    color: '#fff5e0',
    intensity: 0.6,
    castShadow: true,
  },
];

/**
 * High-fidelity 3D renderer.
 *
 * In production, this delegates to a Three.js server-side renderer
 * or a cloud GPU pipeline. This implementation defines the scene
 * graph and rendering contract.
 */
export class Renderer {
  private bus?: SpatialEventBus;

  constructor(bus?: SpatialEventBus) {
    this.bus = bus;
  }

  /** Build a renderable scene from meshes. */
  buildScene(
    meshes: Mesh3D[],
    config: Partial<RenderConfig> = {},
    lights: LightSource[] = DEFAULT_LIGHTS,
  ): Scene {
    const mergedConfig = { ...DEFAULT_CONFIG, ...config };

    // Compute automatic camera placement
    const bounds = this.computeSceneBounds(meshes);
    const camera = this.computeCamera(bounds, mergedConfig);

    return {
      meshes,
      lights,
      camera,
      config: mergedConfig,
    };
  }

  /** Execute a render pass. */
  async render(scene: Scene): Promise<RenderOutput> {
    const meshId = scene.meshes[0]?.id ?? 'unknown';
    this.bus?.emit('render:started', meshId);

    const startTime = Date.now();

    // In production: send scene to Three.js SSR or GPU cloud endpoint.
    // This provides the contract and timing instrumentation.
    const totalVertices = scene.meshes.reduce(
      (sum, m) => sum + m.vertices.length,
      0,
    );
    const totalFaces = scene.meshes.reduce(
      (sum, m) => sum + m.faces.length,
      0,
    );

    // Simulate render time based on scene complexity
    const estimatedMs = Math.max(
      100,
      (totalVertices * 0.01 + totalFaces * 0.02) * scene.config.samples,
    );

    const output: RenderOutput = {
      id: uuid(),
      width: scene.config.width,
      height: scene.config.height,
      format: 'png',
      data: Buffer.alloc(0), // placeholder for actual pixel data
      renderTimeMs: Date.now() - startTime,
      camera: scene.camera,
    };

    this.bus?.emit('render:complete', output.id);
    return output;
  }

  /** Compute scene bounding box from all meshes. */
  private computeSceneBounds(meshes: Mesh3D[]): {
    min: Vector3;
    max: Vector3;
    center: Vector3;
  } {
    const min: Vector3 = { x: Infinity, y: Infinity, z: Infinity };
    const max: Vector3 = { x: -Infinity, y: -Infinity, z: -Infinity };

    for (const mesh of meshes) {
      min.x = Math.min(min.x, mesh.bounds.min.x);
      min.y = Math.min(min.y, mesh.bounds.min.y);
      min.z = Math.min(min.z, mesh.bounds.min.z);
      max.x = Math.max(max.x, mesh.bounds.max.x);
      max.y = Math.max(max.y, mesh.bounds.max.y);
      max.z = Math.max(max.z, mesh.bounds.max.z);
    }

    // Handle empty scene
    if (!isFinite(min.x)) {
      return {
        min: { x: 0, y: 0, z: 0 },
        max: { x: 10, y: 3, z: 10 },
        center: { x: 5, y: 1.5, z: 5 },
      };
    }

    return {
      min,
      max,
      center: {
        x: (min.x + max.x) / 2,
        y: (min.y + max.y) / 2,
        z: (min.z + max.z) / 2,
      },
    };
  }

  /** Compute camera placement to frame the entire scene. */
  private computeCamera(
    bounds: { min: Vector3; max: Vector3; center: Vector3 },
    config: RenderConfig,
  ): Camera {
    const dx = bounds.max.x - bounds.min.x;
    const dy = bounds.max.y - bounds.min.y;
    const dz = bounds.max.z - bounds.min.z;
    const maxDim = Math.max(dx, dy, dz, 1);

    // Place camera at 45-degree angle looking at center
    const distance = maxDim * 1.5;
    return {
      position: {
        x: bounds.center.x + distance * 0.7,
        y: bounds.center.y + distance * 0.5,
        z: bounds.center.z + distance * 0.7,
      },
      target: bounds.center,
      fov: 50,
      near: 0.1,
      far: distance * 4,
    };
  }
}
