import { assignZones } from './zoning';
import { FloorPlan, Room } from '../core/types';

function makeRoom(name: string, area: number): Room {
  return {
    id: `room-${name.toLowerCase().replace(/\s/g, '-')}`,
    name,
    walls: [],
    floorArea: area,
    ceilingHeight: { value: 2.7, unit: 'm', confidence: 1 },
  };
}

function makePlan(rooms: Room[]): FloorPlan {
  return {
    id: 'plan-1',
    name: 'Test Plan',
    sourceType: 'manual',
    rooms,
    walls: [],
    bounds: { min: { x: 0, y: 0 }, max: { x: 10, y: 10 } },
    scale: 1,
    metadata: { createdAt: new Date(), updatedAt: new Date() },
  };
}

describe('zoning', () => {
  it('assigns zones to all rooms', () => {
    const rooms = [
      makeRoom('Living Room', 30),
      makeRoom('Bedroom', 15),
      makeRoom('Office', 12),
      makeRoom('Kitchen', 10),
      makeRoom('Hallway', 5),
    ];
    const plan = makePlan(rooms);
    const assignments = assignZones(plan);

    expect(assignments).toHaveLength(5);
    for (const a of assignments) {
      expect(a.score).toBeGreaterThan(0);
      expect(a.rationale).toBeTruthy();
    }
  });

  it('assigns social zone to living room', () => {
    const rooms = [makeRoom('Living Room', 25)];
    const plan = makePlan(rooms);
    const assignments = assignZones(plan);

    expect(assignments[0].zone).toBe('social');
  });

  it('assigns recovery zone to bedroom', () => {
    const rooms = [makeRoom('Bedroom', 15)];
    const plan = makePlan(rooms);
    const assignments = assignZones(plan);

    expect(assignments[0].zone).toBe('recovery');
  });

  it('assigns high-performance zone to office', () => {
    const rooms = [makeRoom('Office', 12)];
    const plan = makePlan(rooms);
    const assignments = assignZones(plan);

    expect(assignments[0].zone).toBe('high-performance');
  });

  it('assigns utility zone to kitchen', () => {
    const rooms = [makeRoom('Kitchen', 10)];
    const plan = makePlan(rooms);
    const assignments = assignZones(plan);

    expect(assignments[0].zone).toBe('utility');
  });

  it('produces diverse zone assignments for a full home', () => {
    const rooms = [
      makeRoom('Living Room', 30),
      makeRoom('Master Bedroom', 18),
      makeRoom('Office', 12),
      makeRoom('Kitchen', 10),
      makeRoom('Hallway', 5),
      makeRoom('Yoga Room', 8),
    ];
    const plan = makePlan(rooms);
    const assignments = assignZones(plan);

    const uniqueZones = new Set(assignments.map((a) => a.zone));
    expect(uniqueZones.size).toBeGreaterThanOrEqual(4);
  });
});
