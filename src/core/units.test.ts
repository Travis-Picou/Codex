import { toMetres, convert, measurement, areaSqM, variancePercent } from './units';
import { Measurement } from './types';

describe('units', () => {
  describe('toMetres', () => {
    it('converts millimetres to metres', () => {
      expect(toMetres({ value: 1000, unit: 'mm', confidence: 1 })).toBe(1);
    });

    it('converts centimetres to metres', () => {
      expect(toMetres({ value: 100, unit: 'cm', confidence: 1 })).toBe(1);
    });

    it('passes through metres unchanged', () => {
      expect(toMetres({ value: 5.5, unit: 'm', confidence: 1 })).toBe(5.5);
    });

    it('converts feet to metres', () => {
      expect(toMetres({ value: 1, unit: 'ft', confidence: 1 })).toBeCloseTo(0.3048, 4);
    });

    it('converts inches to metres', () => {
      expect(toMetres({ value: 1, unit: 'in', confidence: 1 })).toBeCloseTo(0.0254, 4);
    });
  });

  describe('convert', () => {
    it('converts metres to feet', () => {
      const result = convert({ value: 1, unit: 'm', confidence: 0.9 }, 'ft');
      expect(result.value).toBeCloseTo(3.2808, 3);
      expect(result.unit).toBe('ft');
      expect(result.confidence).toBe(0.9);
    });

    it('converts feet to inches', () => {
      const result = convert({ value: 1, unit: 'ft', confidence: 1 }, 'in');
      expect(result.value).toBeCloseTo(12, 2);
    });
  });

  describe('measurement', () => {
    it('creates a measurement with full confidence', () => {
      const m = measurement(3.5, 'm');
      expect(m.value).toBe(3.5);
      expect(m.unit).toBe('m');
      expect(m.confidence).toBe(1.0);
    });
  });

  describe('areaSqM', () => {
    it('computes area in square metres from two measurements', () => {
      const width: Measurement = { value: 3, unit: 'm', confidence: 1 };
      const length: Measurement = { value: 4, unit: 'm', confidence: 1 };
      expect(areaSqM(width, length)).toBe(12);
    });

    it('handles mixed units', () => {
      const width: Measurement = { value: 10, unit: 'ft', confidence: 1 };
      const length: Measurement = { value: 300, unit: 'cm', confidence: 1 };
      expect(areaSqM(width, length)).toBeCloseTo(0.3048 * 10 * 3, 3);
    });
  });

  describe('variancePercent', () => {
    it('returns 0 for identical measurements', () => {
      const a: Measurement = { value: 5, unit: 'm', confidence: 1 };
      const b: Measurement = { value: 5, unit: 'm', confidence: 1 };
      expect(variancePercent(a, b)).toBe(0);
    });

    it('computes correct variance percentage', () => {
      const physical: Measurement = { value: 10, unit: 'm', confidence: 1 };
      const digital: Measurement = { value: 10.5, unit: 'm', confidence: 0.8 };
      expect(variancePercent(physical, digital)).toBeCloseTo(5, 1);
    });

    it('handles zero physical measurement', () => {
      const physical: Measurement = { value: 0, unit: 'm', confidence: 1 };
      const digital: Measurement = { value: 0, unit: 'm', confidence: 1 };
      expect(variancePercent(physical, digital)).toBe(0);
    });

    it('returns 100 for zero physical with non-zero digital', () => {
      const physical: Measurement = { value: 0, unit: 'm', confidence: 1 };
      const digital: Measurement = { value: 5, unit: 'm', confidence: 1 };
      expect(variancePercent(physical, digital)).toBe(100);
    });
  });
});
