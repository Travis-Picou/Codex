import { v4 as uuid } from 'uuid';

/**
 * MedTech-grade Design Controls applied to home structural changes.
 *
 * Follows the V-model: User Needs → Design Input → Design Output →
 * Verification → Validation.
 */

export type ControlStatus = 'draft' | 'in-review' | 'approved' | 'rejected';

export type RiskSeverity = 'negligible' | 'minor' | 'major' | 'critical';
export type RiskProbability = 'remote' | 'unlikely' | 'occasional' | 'likely' | 'frequent';

export interface RiskEntry {
  id: string;
  hazard: string;
  severity: RiskSeverity;
  probability: RiskProbability;
  riskScore: number; // severity × probability index
  mitigation: string;
  residualRisk: RiskSeverity;
  status: ControlStatus;
}

export interface DesignInput {
  id: string;
  requirement: string;
  source: string; // user need ID or regulation reference
  acceptanceCriteria: string;
  status: ControlStatus;
}

export interface DesignOutput {
  id: string;
  designInputId: string;
  specification: string;
  drawings: string[]; // references to floor plan IDs
  status: ControlStatus;
}

export interface VerificationRecord {
  id: string;
  designOutputId: string;
  method: 'inspection' | 'analysis' | 'test' | 'demonstration';
  result: 'pass' | 'fail' | 'pending';
  evidence: string;
  performedBy: string;
  date: Date;
}

export interface ValidationRecord {
  id: string;
  designInputId: string;
  method: string;
  userAcceptance: boolean;
  notes: string;
  date: Date;
}

/** Complete design control file for a project. */
export interface DesignControlFile {
  projectId: string;
  riskAnalysis: RiskEntry[];
  designInputs: DesignInput[];
  designOutputs: DesignOutput[];
  verifications: VerificationRecord[];
  validations: ValidationRecord[];
}

const SEVERITY_INDEX: Record<RiskSeverity, number> = {
  negligible: 1,
  minor: 2,
  major: 3,
  critical: 4,
};

const PROBABILITY_INDEX: Record<RiskProbability, number> = {
  remote: 1,
  unlikely: 2,
  occasional: 3,
  likely: 4,
  frequent: 5,
};

/** Calculate risk score (1–20). */
export function calculateRiskScore(
  severity: RiskSeverity,
  probability: RiskProbability,
): number {
  return SEVERITY_INDEX[severity] * PROBABILITY_INDEX[probability];
}

/**
 * Generates standard risk entries for common renovation hazards.
 */
export function generateStandardRisks(): RiskEntry[] {
  const hazards: Array<{
    hazard: string;
    severity: RiskSeverity;
    probability: RiskProbability;
    mitigation: string;
    residual: RiskSeverity;
  }> = [
    {
      hazard: 'Load-bearing wall removal without proper support',
      severity: 'critical',
      probability: 'unlikely',
      mitigation: 'Structural engineer review required before any wall removal',
      residual: 'negligible',
    },
    {
      hazard: 'Electrical overload from circuit changes',
      severity: 'major',
      probability: 'occasional',
      mitigation: 'Licensed electrician must verify load calculations',
      residual: 'minor',
    },
    {
      hazard: 'Water damage from plumbing modifications',
      severity: 'major',
      probability: 'occasional',
      mitigation: 'Pressure testing after all plumbing changes; 24hr monitoring',
      residual: 'minor',
    },
    {
      hazard: 'Asbestos exposure during demolition (pre-1980 homes)',
      severity: 'critical',
      probability: 'likely',
      mitigation: 'Professional asbestos testing before any demolition work',
      residual: 'negligible',
    },
    {
      hazard: 'Improper ventilation in sealed spaces',
      severity: 'minor',
      probability: 'occasional',
      mitigation: 'HVAC assessment for all room layout changes',
      residual: 'negligible',
    },
    {
      hazard: 'Floor loading capacity exceeded',
      severity: 'major',
      probability: 'unlikely',
      mitigation: 'Weight calculation for heavy fixtures (stone counters, large tubs)',
      residual: 'negligible',
    },
  ];

  return hazards.map((h) => ({
    id: uuid(),
    hazard: h.hazard,
    severity: h.severity,
    probability: h.probability,
    riskScore: calculateRiskScore(h.severity, h.probability),
    mitigation: h.mitigation,
    residualRisk: h.residual,
    status: 'draft' as ControlStatus,
  }));
}

/** Create an empty design control file for a project. */
export function createDesignControlFile(projectId: string): DesignControlFile {
  return {
    projectId,
    riskAnalysis: generateStandardRisks(),
    designInputs: [],
    designOutputs: [],
    verifications: [],
    validations: [],
  };
}

/** Add a design input requirement. */
export function addDesignInput(
  file: DesignControlFile,
  requirement: string,
  source: string,
  acceptanceCriteria: string,
): DesignInput {
  const input: DesignInput = {
    id: uuid(),
    requirement,
    source,
    acceptanceCriteria,
    status: 'draft',
  };
  file.designInputs.push(input);
  return input;
}

/** Add a design output linked to an input. */
export function addDesignOutput(
  file: DesignControlFile,
  designInputId: string,
  specification: string,
  drawings: string[] = [],
): DesignOutput {
  const output: DesignOutput = {
    id: uuid(),
    designInputId,
    specification,
    drawings,
    status: 'draft',
  };
  file.designOutputs.push(output);
  return output;
}

/** Record a verification. */
export function addVerification(
  file: DesignControlFile,
  designOutputId: string,
  method: VerificationRecord['method'],
  result: VerificationRecord['result'],
  evidence: string,
  performedBy: string,
): VerificationRecord {
  const record: VerificationRecord = {
    id: uuid(),
    designOutputId,
    method,
    result,
    evidence,
    performedBy,
    date: new Date(),
  };
  file.verifications.push(record);
  return record;
}
