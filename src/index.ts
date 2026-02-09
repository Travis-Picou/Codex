/**
 * @codex/spatial-data-3d
 *
 * High-performance agentic system that transforms raw spatial data
 * (videos, floor plans, dimensions) into actionable, 3D-rendered
 * design intelligence.
 */

// Core
export * from './core';

// Ingestion
export * from './ingestion';

// Digitization
export * from './digitization';

// Design Intelligence
export * from './intelligence';

// Project Management
export * from './project';

// IoT Integration
export * from './iot';

// Metrics & Observability
export * from './metrics';

// Pipeline Orchestrator
export { SpatialPipeline } from './pipeline';
export type { PipelineResult } from './pipeline';
