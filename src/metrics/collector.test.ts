import { MetricsCollector } from './collector';

describe('MetricsCollector', () => {
  it('records and retrieves generic metrics', () => {
    const collector = new MetricsCollector();
    collector.record('test_metric', 42, 'units');
    expect(collector.getEntries()).toHaveLength(1);
    expect(collector.getEntries()[0].value).toBe(42);
  });

  it('records render time', () => {
    const collector = new MetricsCollector();
    const upload = new Date('2024-01-01T00:00:00Z');
    const render = new Date('2024-01-01T00:00:05Z');
    const metric = collector.recordRenderTime('plan-1', upload, render);
    expect(metric.totalMs).toBe(5000);
  });

  it('records accuracy delta', () => {
    const collector = new MetricsCollector();
    const metric = collector.recordAccuracy('plan-1', 3.5, true);
    expect(metric.overallVariancePercent).toBe(3.5);
    expect(metric.meetsThreshold).toBe(true);
  });

  it('records activation energy', () => {
    const collector = new MetricsCollector();
    const metric = collector.recordActivation('session-1', 7, 'upload', 'checkout');
    expect(metric.clickCount).toBe(7);
  });

  it('computes summary averages', () => {
    const collector = new MetricsCollector();
    collector.recordRenderTime('p1', new Date(0), new Date(1000));
    collector.recordRenderTime('p2', new Date(0), new Date(3000));
    collector.recordAccuracy('p1', 2, true);
    collector.recordAccuracy('p2', 4, true);
    collector.recordActivation('s1', 5, 'a', 'b');
    collector.recordActivation('s2', 9, 'a', 'b');

    const summary = collector.getSummary();
    expect(summary.avgRenderTimeMs).toBe(2000);
    expect(summary.avgAccuracyDelta).toBe(3);
    expect(summary.avgActivationClicks).toBe(7);
  });

  it('handles empty summary', () => {
    const collector = new MetricsCollector();
    const summary = collector.getSummary();
    expect(summary.avgRenderTimeMs).toBe(0);
    expect(summary.avgAccuracyDelta).toBe(0);
    expect(summary.avgActivationClicks).toBe(0);
    expect(summary.totalMetrics).toBe(0);
  });
});
