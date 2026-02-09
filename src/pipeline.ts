import { v4 as uuid } from 'uuid';
import { FloorPlan, Mesh3D, Project, ZoneType } from './core/types';
import { createEventBus, SpatialEventBus } from './core/events';
import { parsePdfFloorPlan, buildFloorPlanFromPdf } from './ingestion/pdf-parser';
import { VideoProcessor } from './ingestion/video-processor';
import { buildFloorPlanFromManualInput, ManualDimensionInput } from './ingestion/manual-input';
import { MeshBuilder } from './digitization/mesh-builder';
import { validateAccuracy, PhysicalReference, AccuracyReport } from './digitization/accuracy';
import { assignZones } from './intelligence/zoning';
import { suggestPlacements } from './intelligence/placement';
import { Renderer, RenderOutput, Scene } from './intelligence/renderer';
import { estimateCost } from './intelligence/materials';
import { generateGanttChart, ComplexityFactors, GanttChart } from './project/gantt';
import { createDesignControlFile, DesignControlFile } from './project/design-controls';
import { MetricsCollector } from './metrics/collector';

/** Result of the full pipeline execution. */
export interface PipelineResult {
  project: Project;
  floorPlan: FloorPlan;
  mesh: Mesh3D;
  scene: Scene;
  render: RenderOutput;
  zoneAssignments: Array<{ roomId: string; zone: ZoneType; score: number; rationale: string }>;
  placementSuggestions: Array<{ furnitureId: string; roomId: string; rationale: string }>;
  accuracyReport?: AccuracyReport;
  ganttChart: GanttChart;
  designControls: DesignControlFile;
  metrics: ReturnType<MetricsCollector['getSummary']>;
}

/**
 * Orchestrates the full spatial data pipeline:
 *
 *   Ingest → Digitize → Zone → Place → Render → Schedule
 *
 * Each stage emits events on the shared bus for observability.
 */
export class SpatialPipeline {
  private bus: SpatialEventBus;
  private metrics: MetricsCollector;

  constructor(bus?: SpatialEventBus) {
    this.bus = bus ?? createEventBus();
    this.metrics = new MetricsCollector();
  }

  /** Run pipeline from a PDF floor plan. */
  async fromPdf(
    pdfBuffer: Buffer,
    planName: string,
    scale: number = 100,
    physicalRefs?: PhysicalReference[],
  ): Promise<PipelineResult> {
    const uploadTime = new Date();

    const parseResult = await parsePdfFloorPlan(pdfBuffer, this.bus);
    const floorPlan = buildFloorPlanFromPdf(parseResult, planName, scale, this.bus);

    return this.processPlan(floorPlan, uploadTime, physicalRefs);
  }

  /** Run pipeline from a video walkthrough. */
  async fromVideo(
    videoBuffer: Buffer,
    planName: string,
    physicalRefs?: PhysicalReference[],
  ): Promise<PipelineResult> {
    const uploadTime = new Date();

    const processor = new VideoProcessor({}, this.bus);
    const floorPlan = await processor.process(videoBuffer, planName);

    return this.processPlan(floorPlan, uploadTime, physicalRefs);
  }

  /** Run pipeline from manual dimension input. */
  async fromManualInput(
    input: ManualDimensionInput,
    planName: string,
    physicalRefs?: PhysicalReference[],
  ): Promise<PipelineResult> {
    const uploadTime = new Date();

    const floorPlan = buildFloorPlanFromManualInput(input, planName, this.bus);

    return this.processPlan(floorPlan, uploadTime, physicalRefs);
  }

  /** Common pipeline stages after ingestion. */
  private async processPlan(
    floorPlan: FloorPlan,
    uploadTime: Date,
    physicalRefs?: PhysicalReference[],
  ): Promise<PipelineResult> {
    // Stage 2: Digitize (2D → 3D)
    const meshBuilder = new MeshBuilder(this.bus);
    const mesh = meshBuilder.build(floorPlan);

    // Stage 3: Accuracy validation
    let accuracyReport: AccuracyReport | undefined;
    if (physicalRefs && physicalRefs.length > 0) {
      accuracyReport = validateAccuracy(floorPlan, physicalRefs);
      this.metrics.recordAccuracy(
        floorPlan.id,
        accuracyReport.overallVariance,
        accuracyReport.meetsThreshold,
      );
    }

    // Stage 4: Strategic zoning
    const zoneAssignments = assignZones(floorPlan);

    // Apply zone assignments to floor plan
    const zoneMap = new Map<string, ZoneType>();
    for (const za of zoneAssignments) {
      zoneMap.set(za.roomId, za.zone);
      const room = floorPlan.rooms.find((r) => r.id === za.roomId);
      if (room) room.zone = za.zone;
    }

    // Stage 5: Furniture placement
    const placementSuggestions = suggestPlacements(floorPlan, zoneMap);

    // Stage 6: Render
    const renderer = new Renderer(this.bus);
    const scene = renderer.buildScene([mesh]);
    const render = await renderer.render(scene);

    const renderTime = new Date();
    this.metrics.recordRenderTime(floorPlan.id, uploadTime, renderTime);

    // Stage 7: Project management
    const totalArea = floorPlan.rooms.reduce((s, r) => s + r.floorArea, 0);
    const ganttChart = generateGanttChart(floorPlan.name, {
      roomCount: floorPlan.rooms.length,
      totalAreaSqM: totalArea,
      structuralChanges: false,
      electricalWork: true,
      plumbingWork: true,
      customFinishes: true,
    });

    const designControls = createDesignControlFile(floorPlan.id);

    // Build project
    const project: Project = {
      id: uuid(),
      name: floorPlan.name,
      phase: 'mvp',
      floorPlans: [floorPlan],
      createdAt: uploadTime,
      updatedAt: renderTime,
    };

    this.bus.emit('project:milestone', 'pipeline-complete');

    return {
      project,
      floorPlan,
      mesh,
      scene,
      render,
      zoneAssignments,
      placementSuggestions: placementSuggestions.map((p) => ({
        furnitureId: p.furnitureId,
        roomId: p.roomId,
        rationale: p.rationale,
      })),
      accuracyReport,
      ganttChart,
      designControls,
      metrics: this.metrics.getSummary(),
    };
  }

  /** Get the event bus for subscribing to pipeline events. */
  getEventBus(): SpatialEventBus {
    return this.bus;
  }

  /** Get the metrics collector. */
  getMetrics(): MetricsCollector {
    return this.metrics;
  }
}
