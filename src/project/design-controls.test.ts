import {
  createDesignControlFile,
  addDesignInput,
  addDesignOutput,
  addVerification,
  calculateRiskScore,
  generateStandardRisks,
} from './design-controls';

describe('design-controls', () => {
  describe('calculateRiskScore', () => {
    it('returns 4 for critical × remote', () => {
      expect(calculateRiskScore('critical', 'remote')).toBe(4);
    });

    it('returns 20 for critical × frequent', () => {
      expect(calculateRiskScore('critical', 'frequent')).toBe(20);
    });

    it('returns 1 for negligible × remote', () => {
      expect(calculateRiskScore('negligible', 'remote')).toBe(1);
    });
  });

  describe('generateStandardRisks', () => {
    it('generates at least 5 standard risks', () => {
      const risks = generateStandardRisks();
      expect(risks.length).toBeGreaterThanOrEqual(5);
    });

    it('all risks have valid risk scores', () => {
      const risks = generateStandardRisks();
      for (const risk of risks) {
        expect(risk.riskScore).toBeGreaterThanOrEqual(1);
        expect(risk.riskScore).toBeLessThanOrEqual(20);
      }
    });
  });

  describe('design control file', () => {
    it('creates file with standard risks', () => {
      const file = createDesignControlFile('proj-1');
      expect(file.projectId).toBe('proj-1');
      expect(file.riskAnalysis.length).toBeGreaterThan(0);
    });

    it('supports full V-model workflow', () => {
      const file = createDesignControlFile('proj-1');

      const input = addDesignInput(
        file,
        'Kitchen counter must be 36" from floor',
        'user-need-001',
        'Counter height 36" ± 0.5"',
      );
      expect(file.designInputs).toHaveLength(1);

      const output = addDesignOutput(
        file,
        input.id,
        'Counter spec: 36" Quartz top on 35.25" base cabinet',
        ['plan-001'],
      );
      expect(file.designOutputs).toHaveLength(1);

      const verification = addVerification(
        file,
        output.id,
        'inspection',
        'pass',
        'Measured 36.1" — within tolerance',
        'Inspector A',
      );
      expect(file.verifications).toHaveLength(1);
      expect(verification.result).toBe('pass');
    });
  });
});
