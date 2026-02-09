import { buildFloorPlanFromManualInput, ManualDimensionInput } from './manual-input';

describe('manual-input', () => {
  const input: ManualDimensionInput = {
    rooms: [
      {
        name: 'Living Room',
        width: { value: 5, unit: 'm', confidence: 1 },
        length: { value: 7, unit: 'm', confidence: 1 },
        ceilingHeight: { value: 2.7, unit: 'm', confidence: 1 },
      },
      {
        name: 'Bedroom',
        width: { value: 4, unit: 'm', confidence: 1 },
        length: { value: 4.5, unit: 'm', confidence: 1 },
        ceilingHeight: { value: 2.7, unit: 'm', confidence: 1 },
      },
    ],
  };

  it('creates a floor plan with the correct number of rooms', () => {
    const plan = buildFloorPlanFromManualInput(input, 'Test Plan');
    expect(plan.rooms).toHaveLength(2);
  });

  it('names rooms correctly', () => {
    const plan = buildFloorPlanFromManualInput(input, 'Test Plan');
    expect(plan.rooms[0].name).toBe('Living Room');
    expect(plan.rooms[1].name).toBe('Bedroom');
  });

  it('creates 4 walls per room', () => {
    const plan = buildFloorPlanFromManualInput(input, 'Test Plan');
    // 2 rooms × 4 walls = 8 walls
    expect(plan.walls).toHaveLength(8);
    expect(plan.rooms[0].walls).toHaveLength(4);
    expect(plan.rooms[1].walls).toHaveLength(4);
  });

  it('computes floor area correctly', () => {
    const plan = buildFloorPlanFromManualInput(input, 'Test Plan');
    expect(plan.rooms[0].floorArea).toBeCloseTo(35, 1); // 5 × 7
    expect(plan.rooms[1].floorArea).toBeCloseTo(18, 1); // 4 × 4.5
  });

  it('sets source type to manual', () => {
    const plan = buildFloorPlanFromManualInput(input, 'Test Plan');
    expect(plan.sourceType).toBe('manual');
  });

  it('computes bounds covering all walls', () => {
    const plan = buildFloorPlanFromManualInput(input, 'Test Plan');
    expect(plan.bounds.min.x).toBe(0);
    expect(plan.bounds.min.y).toBe(0);
    expect(plan.bounds.max.x).toBeGreaterThan(0);
    expect(plan.bounds.max.y).toBeGreaterThan(0);
  });
});
