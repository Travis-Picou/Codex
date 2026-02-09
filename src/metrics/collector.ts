/** Performance metrics tracking per the PRD observability requirements. */

export interface MetricEntry {
  name: string;
  value: number;
  unit: string;
  timestamp: Date;
  tags: Record<string, string>;
}

export interface TimeToRenderMetric {
  floorPlanId: string;
  uploadTimestamp: Date;
  renderCompleteTimestamp: Date;
  totalMs: number;
}

export interface AccuracyDeltaMetric {
  floorPlanId: string;
  overallVariancePercent: number;
  meetsThreshold: boolean;
}

export interface ActivationEnergyMetric {
  sessionId: string;
  clickCount: number;
  startAction: string;
  endAction: string;
}

/**
 * Centralized metrics collector.
 *
 * Tracks the three key performance metrics defined in the PRD:
 *   1. Time to Render — upload to 3D model
 *   2. Accuracy Delta — physical vs digital alignment
 *   3. Activation Energy — clicks from "idea" to "shopping cart"
 */
export class MetricsCollector {
  private entries: MetricEntry[] = [];
  private renderMetrics: TimeToRenderMetric[] = [];
  private accuracyMetrics: AccuracyDeltaMetric[] = [];
  private activationMetrics: ActivationEnergyMetric[] = [];

  /** Record a generic metric. */
  record(name: string, value: number, unit: string, tags: Record<string, string> = {}): void {
    this.entries.push({ name, value, unit, timestamp: new Date(), tags });
  }

  /** Record time-to-render. */
  recordRenderTime(
    floorPlanId: string,
    uploadTime: Date,
    renderCompleteTime: Date,
  ): TimeToRenderMetric {
    const metric: TimeToRenderMetric = {
      floorPlanId,
      uploadTimestamp: uploadTime,
      renderCompleteTimestamp: renderCompleteTime,
      totalMs: renderCompleteTime.getTime() - uploadTime.getTime(),
    };
    this.renderMetrics.push(metric);
    this.record('time_to_render_ms', metric.totalMs, 'ms', { floorPlanId });
    return metric;
  }

  /** Record accuracy delta. */
  recordAccuracy(
    floorPlanId: string,
    variancePercent: number,
    meetsThreshold: boolean,
  ): AccuracyDeltaMetric {
    const metric: AccuracyDeltaMetric = {
      floorPlanId,
      overallVariancePercent: variancePercent,
      meetsThreshold,
    };
    this.accuracyMetrics.push(metric);
    this.record('accuracy_delta_percent', variancePercent, '%', {
      floorPlanId,
      meets_threshold: String(meetsThreshold),
    });
    return metric;
  }

  /** Record activation energy. */
  recordActivation(
    sessionId: string,
    clickCount: number,
    startAction: string,
    endAction: string,
  ): ActivationEnergyMetric {
    const metric: ActivationEnergyMetric = {
      sessionId,
      clickCount,
      startAction,
      endAction,
    };
    this.activationMetrics.push(metric);
    this.record('activation_energy_clicks', clickCount, 'clicks', {
      sessionId,
      startAction,
      endAction,
    });
    return metric;
  }

  /** Get summary statistics. */
  getSummary(): {
    avgRenderTimeMs: number;
    avgAccuracyDelta: number;
    avgActivationClicks: number;
    totalMetrics: number;
  } {
    const avgRender = avg(this.renderMetrics.map((m) => m.totalMs));
    const avgAccuracy = avg(this.accuracyMetrics.map((m) => m.overallVariancePercent));
    const avgActivation = avg(this.activationMetrics.map((m) => m.clickCount));

    return {
      avgRenderTimeMs: avgRender,
      avgAccuracyDelta: avgAccuracy,
      avgActivationClicks: avgActivation,
      totalMetrics: this.entries.length,
    };
  }

  /** Get all raw entries (for export). */
  getEntries(): ReadonlyArray<MetricEntry> {
    return this.entries;
  }
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((s, v) => s + v, 0) / values.length;
}
