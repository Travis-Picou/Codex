import { generateGanttChart, ComplexityFactors } from './gantt';

describe('gantt', () => {
  const baseFactors: ComplexityFactors = {
    roomCount: 5,
    totalAreaSqM: 80,
    structuralChanges: false,
    electricalWork: true,
    plumbingWork: true,
    customFinishes: false,
  };

  it('generates a chart with tasks', () => {
    const chart = generateGanttChart('Test Reno', baseFactors);
    expect(chart.tasks.length).toBeGreaterThan(0);
    expect(chart.projectName).toBe('Test Reno');
  });

  it('computes start and end days for all tasks', () => {
    const chart = generateGanttChart('Test Reno', baseFactors);
    for (const task of chart.tasks) {
      expect(task.startDay).toBeDefined();
      expect(task.endDay).toBeDefined();
      expect(task.endDay!).toBeGreaterThan(task.startDay!);
    }
  });

  it('first task starts at day 0', () => {
    const chart = generateGanttChart('Test Reno', baseFactors);
    const starts = chart.tasks.map((t) => t.startDay!);
    expect(Math.min(...starts)).toBe(0);
  });

  it('totalDays equals the latest end day', () => {
    const chart = generateGanttChart('Test Reno', baseFactors);
    const maxEnd = Math.max(...chart.tasks.map((t) => t.endDay!));
    expect(chart.totalDays).toBe(maxEnd);
  });

  it('critical path has at least 2 tasks', () => {
    const chart = generateGanttChart('Test Reno', baseFactors);
    expect(chart.criticalPath.length).toBeGreaterThanOrEqual(2);
  });

  it('structural changes add structural task', () => {
    const factors: ComplexityFactors = { ...baseFactors, structuralChanges: true };
    const chart = generateGanttChart('Structural Reno', factors);
    const names = chart.tasks.map((t) => t.name);
    expect(names).toContain('Structural modifications');
  });

  it('larger area increases total days', () => {
    const small = generateGanttChart('Small', { ...baseFactors, totalAreaSqM: 30 });
    const large = generateGanttChart('Large', { ...baseFactors, totalAreaSqM: 200 });
    expect(large.totalDays).toBeGreaterThan(small.totalDays);
  });
});
