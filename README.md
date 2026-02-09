# Codex — Spatial Data 3D System

High-performance agentic system that transforms raw spatial data (videos, floor plans, dimensions) into actionable, 3D-rendered design intelligence.

## Architecture

```
src/
├── core/           # Types, units, validation, event bus
├── ingestion/      # PDF floor plans, video walkthrough, manual dimensions
├── digitization/   # 2D→3D mesh builder, accuracy validation
├── intelligence/   # Strategic zoning, furniture placement, materials catalog, renderer
├── project/        # Gantt chart generation, MedTech-grade design controls
├── iot/            # Raspberry Pi / OpenClaw sensor adapters, environment monitor
├── metrics/        # Time-to-render, accuracy delta, activation energy tracking
├── pipeline.ts     # Full pipeline orchestrator: Ingest → Digitize → Zone → Render
└── index.ts        # Public API
```

## Modules

| Module | Purpose |
|--------|---------|
| **Ingestion** | Multimodal input: PDF floor plans, smartphone video walkthroughs, manual dimension entry |
| **Digitization** | 2D blueprint to 3D mesh extrusion with < 5% variance target |
| **Intelligence** | Strategic zone assignment, AI-driven furniture placement, material catalog with retailer SKU mapping |
| **Project** | Automated Gantt charts, V-model design controls (risk analysis, verification/validation) |
| **IoT** | Raspberry Pi GPIO and OpenClaw adapter for environmental monitoring |
| **Metrics** | Three KPIs: Time to Render, Accuracy Delta, Activation Energy |

## Quick Start

```bash
npm install
npm run build
npm test
```

## Usage

```typescript
import { SpatialPipeline } from '@codex/spatial-data-3d';

const pipeline = new SpatialPipeline();

const result = await pipeline.fromManualInput({
  rooms: [
    {
      name: 'Living Room',
      width: { value: 5, unit: 'm', confidence: 1 },
      length: { value: 7, unit: 'm', confidence: 1 },
      ceilingHeight: { value: 2.7, unit: 'm', confidence: 1 },
    },
  ],
}, 'My Home');

console.log(result.zoneAssignments);
console.log(result.ganttChart);
console.log(result.metrics);
```

## Pipeline Stages

1. **Ingest** — Parse PDF, process video, or accept manual dimensions
2. **Digitize** — Extrude 2D walls into 3D mesh geometry
3. **Validate** — Compare digital measurements against physical references
4. **Zone** — Assign rooms to strategic zones
5. **Place** — Suggest furniture based on zone and room geometry
6. **Render** — Build scene graph with lighting and materials
7. **Schedule** — Generate Gantt chart with critical path analysis
8. **Control** — Apply design controls with risk analysis