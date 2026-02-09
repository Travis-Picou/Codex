import { v4 as uuid } from 'uuid';

/** A task in the renovation timeline. */
export interface GanttTask {
  id: string;
  name: string;
  phase: RenovationPhase;
  durationDays: number;
  dependencies: string[]; // task IDs that must complete first
  startDay?: number; // computed
  endDay?: number; // computed
  progress: number; // 0–1
  assignee?: string;
}

export type RenovationPhase =
  | 'planning'
  | 'demolition'
  | 'structural'
  | 'rough-in'
  | 'insulation'
  | 'drywall'
  | 'flooring'
  | 'painting'
  | 'fixtures'
  | 'finishing'
  | 'inspection';

/** The complete project timeline. */
export interface GanttChart {
  id: string;
  projectName: string;
  tasks: GanttTask[];
  totalDays: number;
  criticalPath: string[]; // task IDs on the critical path
}

/** Complexity factors used to estimate durations. */
export interface ComplexityFactors {
  roomCount: number;
  totalAreaSqM: number;
  structuralChanges: boolean;
  electricalWork: boolean;
  plumbingWork: boolean;
  customFinishes: boolean;
}

/**
 * Generates an automated Gantt chart based on renovation complexity.
 *
 * Duration estimates are derived from industry standard rates adjusted
 * by the complexity factors.
 */
export function generateGanttChart(
  projectName: string,
  factors: ComplexityFactors,
): GanttChart {
  const tasks: GanttTask[] = [];
  const areaMultiplier = Math.max(1, factors.totalAreaSqM / 50);

  // Planning phase
  const planning = createTask('Design review & permits', 'planning',
    Math.ceil(7 * areaMultiplier), []);
  tasks.push(planning);

  // Demolition
  const demo = createTask('Demolition', 'demolition',
    Math.ceil(3 * areaMultiplier), [planning.id]);
  tasks.push(demo);

  // Structural (conditional)
  let lastStructural = demo.id;
  if (factors.structuralChanges) {
    const structural = createTask('Structural modifications', 'structural',
      Math.ceil(10 * areaMultiplier), [demo.id]);
    tasks.push(structural);
    lastStructural = structural.id;
  }

  // Rough-in electrical and plumbing
  const roughInDeps = [lastStructural];
  if (factors.electricalWork) {
    const electrical = createTask('Electrical rough-in', 'rough-in',
      Math.ceil(5 * areaMultiplier), roughInDeps);
    tasks.push(electrical);
    roughInDeps.push(electrical.id);
  }

  if (factors.plumbingWork) {
    const plumbing = createTask('Plumbing rough-in', 'rough-in',
      Math.ceil(5 * areaMultiplier), [lastStructural]);
    tasks.push(plumbing);
    roughInDeps.push(plumbing.id);
  }

  // Insulation
  const insulation = createTask('Insulation', 'insulation',
    Math.ceil(2 * areaMultiplier), roughInDeps);
  tasks.push(insulation);

  // Drywall
  const drywall = createTask('Drywall installation', 'drywall',
    Math.ceil(4 * areaMultiplier), [insulation.id]);
  tasks.push(drywall);

  // Flooring
  const flooring = createTask('Flooring installation', 'flooring',
    Math.ceil(3 * areaMultiplier * (factors.customFinishes ? 1.5 : 1)),
    [drywall.id]);
  tasks.push(flooring);

  // Painting
  const painting = createTask('Painting', 'painting',
    Math.ceil(3 * areaMultiplier), [drywall.id]);
  tasks.push(painting);

  // Fixtures
  const fixtures = createTask('Fixture installation', 'fixtures',
    Math.ceil(3 * areaMultiplier), [flooring.id, painting.id]);
  tasks.push(fixtures);

  // Finishing
  const finishing = createTask('Finishing touches', 'finishing',
    Math.ceil(2 * areaMultiplier * (factors.customFinishes ? 2 : 1)),
    [fixtures.id]);
  tasks.push(finishing);

  // Final inspection
  const inspection = createTask('Final inspection', 'inspection',
    1, [finishing.id]);
  tasks.push(inspection);

  // Compute schedule using forward pass
  computeSchedule(tasks);

  // Find critical path
  const criticalPath = findCriticalPath(tasks);

  const totalDays = Math.max(...tasks.map((t) => t.endDay ?? 0));

  return {
    id: uuid(),
    projectName,
    tasks,
    totalDays,
    criticalPath,
  };
}

function createTask(
  name: string,
  phase: RenovationPhase,
  durationDays: number,
  dependencies: string[],
): GanttTask {
  return {
    id: uuid(),
    name,
    phase,
    durationDays,
    dependencies: [...dependencies],
    progress: 0,
  };
}

/** Forward pass: compute start/end days from dependencies. */
function computeSchedule(tasks: GanttTask[]): void {
  const taskMap = new Map<string, GanttTask>();
  for (const t of tasks) taskMap.set(t.id, t);

  const resolved = new Set<string>();

  // Iterative resolution (topological order)
  let changed = true;
  while (changed) {
    changed = false;
    for (const task of tasks) {
      if (resolved.has(task.id)) continue;

      const depsResolved = task.dependencies.every((d) => resolved.has(d));
      if (!depsResolved) continue;

      const depEnds = task.dependencies.map(
        (d) => taskMap.get(d)?.endDay ?? 0,
      );
      task.startDay = depEnds.length > 0 ? Math.max(...depEnds) : 0;
      task.endDay = task.startDay + task.durationDays;
      resolved.add(task.id);
      changed = true;
    }
  }
}

/** Backward trace from final task to find critical path. */
function findCriticalPath(tasks: GanttTask[]): string[] {
  if (tasks.length === 0) return [];

  const taskMap = new Map<string, GanttTask>();
  for (const t of tasks) taskMap.set(t.id, t);

  // Find the task with the latest end
  let latest = tasks[0];
  for (const t of tasks) {
    if ((t.endDay ?? 0) > (latest.endDay ?? 0)) latest = t;
  }

  const path: string[] = [];
  let current: GanttTask | undefined = latest;

  while (current) {
    path.unshift(current.id);

    // Find the dependency that ends latest (predecessor on critical path)
    let latestDep: GanttTask | undefined;
    for (const depId of current.dependencies) {
      const dep = taskMap.get(depId);
      if (!dep) continue;
      if (!latestDep || (dep.endDay ?? 0) > (latestDep.endDay ?? 0)) {
        latestDep = dep;
      }
    }
    current = latestDep;
  }

  return path;
}
