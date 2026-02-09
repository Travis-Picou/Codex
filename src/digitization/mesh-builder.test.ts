import { MeshBuilder } from './mesh-builder';
import { buildFloorPlanFromManualInput } from '../ingestion/manual-input';

describe('MeshBuilder', () => {
  const input = {
    rooms: [
      {
        name: 'Test Room',
        width: { value: 4, unit: 'm' as const, confidence: 1 },
        length: { value: 5, unit: 'm' as const, confidence: 1 },
        ceilingHeight: { value: 2.7, unit: 'm' as const, confidence: 1 },
      },
    ],
  };

  it('builds a mesh from a floor plan', () => {
    const plan = buildFloorPlanFromManualInput(input, 'Test');
    const builder = new MeshBuilder();
    const mesh = builder.build(plan);

    expect(mesh.id).toBeDefined();
    expect(mesh.vertices.length).toBeGreaterThan(0);
    expect(mesh.faces.length).toBeGreaterThan(0);
  });

  it('generates default materials (wall, floor, ceiling)', () => {
    const plan = buildFloorPlanFromManualInput(input, 'Test');
    const builder = new MeshBuilder();
    const mesh = builder.build(plan);

    expect(mesh.materials).toHaveLength(3);
    expect(mesh.materials.map((m) => m.type)).toEqual(
      expect.arrayContaining(['drywall', 'hardwood']),
    );
  });

  it('creates 8 vertices per wall (box extrusion)', () => {
    const plan = buildFloorPlanFromManualInput(input, 'Test');
    const builder = new MeshBuilder();
    const mesh = builder.build(plan);

    // 4 walls × 8 vertices = 32, plus room floor/ceiling vertices
    expect(mesh.vertices.length).toBeGreaterThanOrEqual(32);
  });

  it('computes non-trivial bounding box', () => {
    const plan = buildFloorPlanFromManualInput(input, 'Test');
    const builder = new MeshBuilder();
    const mesh = builder.build(plan);

    const { min, max } = mesh.bounds;
    expect(max.x - min.x).toBeGreaterThan(0);
    expect(max.y - min.y).toBeGreaterThan(0);
    expect(max.z - min.z).toBeGreaterThan(0);
  });
});
