import { FloorPlan, Measurement, WallSegment } from '../core/types';
import { toMetres, variancePercent } from '../core/units';

/** Physical measurement reference for validation. */
export interface PhysicalReference {
  wallId: string;
  measuredLength: Measurement;
  measuredHeight?: Measurement;
  measuredThickness?: Measurement;
}

/** Accuracy report for a single wall. */
export interface WallAccuracyResult {
  wallId: string;
  lengthVariance: number; // percentage
  heightVariance?: number;
  thicknessVariance?: number;
  meetsThreshold: boolean;
}

/** Overall accuracy report. */
export interface AccuracyReport {
  floorPlanId: string;
  wallResults: WallAccuracyResult[];
  overallVariance: number;
  meetsThreshold: boolean;
  threshold: number;
}

/**
 * Validates digital measurements against physical references.
 *
 * The PRD requires < 5% variance from physical measurements.
 */
export function validateAccuracy(
  plan: FloorPlan,
  references: PhysicalReference[],
  threshold: number = 5.0, // percentage
): AccuracyReport {
  const wallMap = new Map<string, WallSegment>();
  for (const w of plan.walls) {
    wallMap.set(w.id, w);
  }

  const wallResults: WallAccuracyResult[] = [];
  let totalVariance = 0;
  let count = 0;

  for (const ref of references) {
    const wall = wallMap.get(ref.wallId);
    if (!wall) continue;

    const lengthVar = variancePercent(ref.measuredLength, wall.dimensions.length);

    const heightVar = ref.measuredHeight
      ? variancePercent(ref.measuredHeight, wall.dimensions.height)
      : undefined;

    const thicknessVar = ref.measuredThickness
      ? variancePercent(ref.measuredThickness, wall.dimensions.thickness)
      : undefined;

    const maxVar = Math.max(
      lengthVar,
      heightVar ?? 0,
      thicknessVar ?? 0,
    );

    wallResults.push({
      wallId: ref.wallId,
      lengthVariance: lengthVar,
      heightVariance: heightVar,
      thicknessVariance: thicknessVar,
      meetsThreshold: maxVar <= threshold,
    });

    totalVariance += lengthVar;
    count++;
  }

  const overallVariance = count > 0 ? totalVariance / count : 0;

  return {
    floorPlanId: plan.id,
    wallResults,
    overallVariance,
    meetsThreshold: overallVariance <= threshold,
    threshold,
  };
}
