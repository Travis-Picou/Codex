import { z } from 'zod';
import { LengthUnit } from './types';

const lengthUnits: [LengthUnit, ...LengthUnit[]] = ['mm', 'cm', 'm', 'in', 'ft'];

export const MeasurementSchema = z.object({
  value: z.number().nonnegative(),
  unit: z.enum(lengthUnits),
  confidence: z.number().min(0).max(1),
});

export const Vector2Schema = z.object({
  x: z.number(),
  y: z.number(),
});

export const Vector3Schema = z.object({
  x: z.number(),
  y: z.number(),
  z: z.number(),
});

export const OpeningSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(['door', 'window', 'archway', 'pass-through']),
  position: Vector2Schema,
  width: MeasurementSchema,
  height: MeasurementSchema,
  sillHeight: MeasurementSchema.optional(),
});

export const WallDimensionsSchema = z.object({
  length: MeasurementSchema,
  height: MeasurementSchema,
  thickness: MeasurementSchema,
});

export const WallSegmentSchema = z.object({
  id: z.string().uuid(),
  start: Vector2Schema,
  end: Vector2Schema,
  dimensions: WallDimensionsSchema,
  openings: z.array(OpeningSchema),
  material: z.string().optional(),
});

export const RoomSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  walls: z.array(z.string().uuid()),
  floorArea: z.number().positive(),
  ceilingHeight: MeasurementSchema,
  zone: z
    .enum([
      'high-performance',
      'mindfulness',
      'recovery',
      'social',
      'utility',
      'transition',
    ])
    .optional(),
});

export const ManualDimensionInputSchema = z.object({
  rooms: z.array(
    z.object({
      name: z.string().min(1),
      width: MeasurementSchema,
      length: MeasurementSchema,
      ceilingHeight: MeasurementSchema,
      wallThickness: MeasurementSchema.optional(),
    }),
  ),
});
