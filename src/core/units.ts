import { LengthUnit, Measurement } from './types';

const TO_METRES: Record<LengthUnit, number> = {
  mm: 0.001,
  cm: 0.01,
  m: 1,
  in: 0.0254,
  ft: 0.3048,
};

/** Convert any measurement to metres. */
export function toMetres(m: Measurement): number {
  return m.value * TO_METRES[m.unit];
}

/** Convert a measurement from one unit to another. */
export function convert(m: Measurement, to: LengthUnit): Measurement {
  const metres = toMetres(m);
  return {
    value: metres / TO_METRES[to],
    unit: to,
    confidence: m.confidence,
  };
}

/** Create a measurement with full confidence. */
export function measurement(value: number, unit: LengthUnit): Measurement {
  return { value, unit, confidence: 1.0 };
}

/** Calculate area in square metres from two measurements. */
export function areaSqM(a: Measurement, b: Measurement): number {
  return toMetres(a) * toMetres(b);
}

/** Compute the percentage variance between two measurements. */
export function variancePercent(
  physical: Measurement,
  digital: Measurement,
): number {
  const p = toMetres(physical);
  const d = toMetres(digital);
  if (p === 0) return d === 0 ? 0 : 100;
  return Math.abs((d - p) / p) * 100;
}
