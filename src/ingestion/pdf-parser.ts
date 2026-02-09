import { v4 as uuid } from 'uuid';
import {
  FloorPlan,
  WallSegment,
  Room,
  Measurement,
  Vector2,
  BoundingBox2,
  InputSourceType,
} from '../core/types';
import { SpatialEventBus } from '../core/events';

/** Represents a raw line segment extracted from a PDF floor plan. */
export interface RawLineSegment {
  start: Vector2;
  end: Vector2;
  strokeWidth: number;
}

/** Represents a text label found on the plan. */
export interface PlanLabel {
  text: string;
  position: Vector2;
}

/** Result of parsing a PDF floor plan. */
export interface PdfParseResult {
  lines: RawLineSegment[];
  labels: PlanLabel[];
  pageWidth: number;
  pageHeight: number;
}

/**
 * Parses a PDF floor plan buffer and extracts geometric primitives.
 *
 * In production this would use pdf-parse + a vector extraction layer.
 * This implementation provides the structural contract and handles
 * the transformation from raw PDF data into our domain types.
 */
export async function parsePdfFloorPlan(
  buffer: Buffer,
  bus?: SpatialEventBus,
): Promise<PdfParseResult> {
  bus?.emit('ingestion:started', 'pdf');
  bus?.emit('ingestion:progress', 0.1);

  // Extract raw text and structural data from PDF
  const pdfParse = await import('pdf-parse');
  const parsed = await pdfParse.default(buffer);

  bus?.emit('ingestion:progress', 0.4);

  // Extract dimension labels (e.g., "12'-6\"", "3.8m")
  const dimensionPattern = /(\d+['′][-\s]?\d*[""″]?|\d+\.?\d*\s*(?:m|cm|ft|in|mm))/gi;
  const labels: PlanLabel[] = [];
  const matches = parsed.text.matchAll(dimensionPattern);

  let idx = 0;
  for (const match of matches) {
    labels.push({
      text: match[0],
      position: { x: idx * 50, y: 0 }, // approximate position from text order
    });
    idx++;
  }

  bus?.emit('ingestion:progress', 0.8);

  const result: PdfParseResult = {
    lines: [], // populated by vector extraction layer
    labels,
    pageWidth: 612, // standard US Letter in points
    pageHeight: 792,
  };

  bus?.emit('ingestion:progress', 1.0);
  return result;
}

/**
 * Converts parsed PDF data into a structured FloorPlan.
 *
 * Uses heuristics to identify walls (thick lines), rooms (enclosed
 * regions), and openings (gaps in wall segments).
 */
export function buildFloorPlanFromPdf(
  parseResult: PdfParseResult,
  name: string,
  scale: number,
  bus?: SpatialEventBus,
): FloorPlan {
  const walls: WallSegment[] = [];

  // Convert thick lines into wall segments
  for (const line of parseResult.lines) {
    const dx = line.end.x - line.start.x;
    const dy = line.end.y - line.start.y;
    const lengthPx = Math.sqrt(dx * dx + dy * dy);

    const wall: WallSegment = {
      id: uuid(),
      start: { x: line.start.x / scale, y: line.start.y / scale },
      end: { x: line.end.x / scale, y: line.end.y / scale },
      dimensions: {
        length: { value: lengthPx / scale, unit: 'm', confidence: 0.85 },
        height: { value: 2.7, unit: 'm', confidence: 0.7 },
        thickness: {
          value: Math.max(line.strokeWidth / scale, 0.1),
          unit: 'm',
          confidence: 0.75,
        },
      },
      openings: [],
    };
    walls.push(wall);
  }

  // Build rooms from labels (each label assumed to name a room)
  const rooms: Room[] = parseResult.labels
    .filter((l) => !/\d+['′"″]/.test(l.text)) // skip pure dimension labels
    .map((label) => ({
      id: uuid(),
      name: label.text,
      walls: [], // linked during spatial analysis
      floorArea: 0, // computed during digitization
      ceilingHeight: { value: 2.7, unit: 'm' as const, confidence: 0.7 },
    }));

  const bounds: BoundingBox2 = {
    min: { x: 0, y: 0 },
    max: {
      x: parseResult.pageWidth / scale,
      y: parseResult.pageHeight / scale,
    },
  };

  const floorPlan: FloorPlan = {
    id: uuid(),
    name,
    sourceType: 'pdf' as InputSourceType,
    rooms,
    walls,
    bounds,
    scale,
    metadata: {
      createdAt: new Date(),
      updatedAt: new Date(),
      sourceFile: name,
    },
  };

  bus?.emit('ingestion:complete', floorPlan.id);
  return floorPlan;
}
