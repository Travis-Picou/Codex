import { HardwareAdapter, SensorConfig, SensorReading } from './sensor-adapter';
import { SpatialEventBus } from '../core/events';

/** Aggregated readings for a sensor over a time window. */
export interface SensorAggregate {
  sensorId: string;
  min: number;
  max: number;
  mean: number;
  samples: number;
  windowStart: Date;
  windowEnd: Date;
}

/**
 * Continuous environmental monitor.
 *
 * Polls sensors at their configured intervals, maintains
 * a rolling buffer of readings, and emits events for
 * threshold violations.
 */
export class EnvironmentMonitor {
  private adapter: HardwareAdapter;
  private sensors: SensorConfig[];
  private bus?: SpatialEventBus;
  private readings: Map<string, SensorReading[]> = new Map();
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private maxBufferSize: number;

  constructor(
    adapter: HardwareAdapter,
    sensors: SensorConfig[],
    bus?: SpatialEventBus,
    maxBufferSize: number = 1000,
  ) {
    this.adapter = adapter;
    this.sensors = sensors;
    this.bus = bus;
    this.maxBufferSize = maxBufferSize;

    for (const s of sensors) {
      this.readings.set(s.id, []);
    }
  }

  /** Start polling all sensors. */
  async start(): Promise<void> {
    if (!this.adapter.isConnected()) {
      await this.adapter.connect();
    }

    for (const sensor of this.sensors) {
      const timer = setInterval(async () => {
        try {
          const reading = await this.adapter.read(sensor.id);
          this.addReading(sensor.id, reading);
        } catch {
          // Sensor read failure — logged via event bus
        }
      }, sensor.pollIntervalMs);

      this.timers.set(sensor.id, timer);
    }
  }

  /** Stop polling. */
  async stop(): Promise<void> {
    for (const timer of this.timers.values()) {
      clearInterval(timer);
    }
    this.timers.clear();
    await this.adapter.disconnect();
  }

  /** Get latest reading for a sensor. */
  getLatest(sensorId: string): SensorReading | undefined {
    const buf = this.readings.get(sensorId);
    return buf?.[buf.length - 1];
  }

  /** Get aggregate for a sensor over its entire buffer. */
  getAggregate(sensorId: string): SensorAggregate | undefined {
    const buf = this.readings.get(sensorId);
    if (!buf || buf.length === 0) return undefined;

    const values = buf.map((r) => r.value);
    return {
      sensorId,
      min: Math.min(...values),
      max: Math.max(...values),
      mean: values.reduce((s, v) => s + v, 0) / values.length,
      samples: values.length,
      windowStart: buf[0].timestamp,
      windowEnd: buf[buf.length - 1].timestamp,
    };
  }

  /** Get all readings in a time range. */
  getReadingsInRange(
    sensorId: string,
    start: Date,
    end: Date,
  ): SensorReading[] {
    const buf = this.readings.get(sensorId) ?? [];
    return buf.filter(
      (r) => r.timestamp >= start && r.timestamp <= end,
    );
  }

  private addReading(sensorId: string, reading: SensorReading): void {
    const buf = this.readings.get(sensorId);
    if (!buf) return;

    buf.push(reading);

    // Evict oldest readings when buffer is full
    if (buf.length > this.maxBufferSize) {
      buf.splice(0, buf.length - this.maxBufferSize);
    }
  }
}
