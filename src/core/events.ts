import { EventEmitter } from 'eventemitter3';

/**
 * Typed event map for the spatial data pipeline.
 * Modules emit events so that the system remains decoupled and observable.
 */
export interface SpatialEvents {
  'ingestion:started': (source: string) => void;
  'ingestion:progress': (percent: number) => void;
  'ingestion:complete': (floorPlanId: string) => void;
  'ingestion:error': (error: Error) => void;

  'digitization:started': (floorPlanId: string) => void;
  'digitization:progress': (percent: number) => void;
  'digitization:complete': (meshId: string) => void;
  'digitization:error': (error: Error) => void;

  'zoning:complete': (roomId: string, zone: string) => void;
  'placement:complete': (roomId: string, count: number) => void;

  'render:started': (meshId: string) => void;
  'render:complete': (outputUri: string) => void;

  'project:milestone': (name: string) => void;

  'iot:reading': (sensorId: string, value: number) => void;
}

export type SpatialEventBus = EventEmitter<SpatialEvents>;

export function createEventBus(): SpatialEventBus {
  return new EventEmitter<SpatialEvents>();
}
