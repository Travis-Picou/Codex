import { SpatialEventBus } from '../core/events';

/** Supported sensor types for environmental monitoring. */
export type SensorType =
  | 'temperature'
  | 'humidity'
  | 'light-level'
  | 'air-quality'
  | 'motion'
  | 'distance'
  | 'pressure';

/** Configuration for a connected sensor. */
export interface SensorConfig {
  id: string;
  type: SensorType;
  name: string;
  roomId?: string;
  pollIntervalMs: number;
  unit: string;
  minValue: number;
  maxValue: number;
}

/** A single sensor reading. */
export interface SensorReading {
  sensorId: string;
  value: number;
  timestamp: Date;
  quality: 'good' | 'degraded' | 'bad';
}

/** Hardware adapter interface for IoT devices. */
export interface HardwareAdapter {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  read(sensorId: string): Promise<SensorReading>;
  isConnected(): boolean;
}

/**
 * Raspberry Pi GPIO adapter for direct sensor access.
 *
 * In production, this would use the `onoff` or `pigpio` Node.js
 * libraries to interface with GPIO pins.
 */
export class RaspberryPiAdapter implements HardwareAdapter {
  private connected = false;
  private sensors: Map<string, SensorConfig> = new Map();
  private bus?: SpatialEventBus;

  constructor(sensors: SensorConfig[], bus?: SpatialEventBus) {
    for (const s of sensors) {
      this.sensors.set(s.id, s);
    }
    this.bus = bus;
  }

  async connect(): Promise<void> {
    // Initialize GPIO pins / I2C bus
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  async read(sensorId: string): Promise<SensorReading> {
    const config = this.sensors.get(sensorId);
    if (!config) throw new Error(`Unknown sensor: ${sensorId}`);
    if (!this.connected) throw new Error('Adapter not connected');

    // In production: read actual GPIO/I2C/SPI value
    const reading: SensorReading = {
      sensorId,
      value: 0, // placeholder for actual hardware read
      timestamp: new Date(),
      quality: 'good',
    };

    this.bus?.emit('iot:reading', sensorId, reading.value);
    return reading;
  }

  isConnected(): boolean {
    return this.connected;
  }
}

/**
 * OpenClaw robotic mapping adapter.
 *
 * Integrates with the OpenClaw hardware for automated room scanning
 * and spatial mapping via distance sensors.
 */
export class OpenClawAdapter implements HardwareAdapter {
  private connected = false;
  private bus?: SpatialEventBus;

  constructor(bus?: SpatialEventBus) {
    this.bus = bus;
  }

  async connect(): Promise<void> {
    // Initialize serial/USB connection to OpenClaw
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  async read(sensorId: string): Promise<SensorReading> {
    if (!this.connected) throw new Error('OpenClaw not connected');

    return {
      sensorId,
      value: 0,
      timestamp: new Date(),
      quality: 'good',
    };
  }

  isConnected(): boolean {
    return this.connected;
  }
}
