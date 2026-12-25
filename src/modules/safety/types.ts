import type { CalculationFormulation, CalculationResult, DosageProtocol } from "@/modules/calculator/types";
import type { MedicationRecord, SourceReference, VerificationStatus } from "@/modules/medication/types";
import type { PatientAge } from "@/modules/patient/types";

export type SafetyRuleCategory = "PATIENT_ELIGIBILITY" | "MEDICATION_VERIFICATION" | "PROTOCOL_VERIFICATION" | "ALLERGY" | "CONTRAINDICATION" | "DRUG_INTERACTION" | "AGE_RESTRICTION" | "WEIGHT_RESTRICTION" | "FORMULATION_COMPATIBILITY" | "MISSING_INFORMATION";
export type SafetySeverity = "INFORMATION" | "WARNING" | "BLOCKING";
export type SafetyEvaluationStatus = "APPROVED_FOR_NEXT_STAGE" | "WARNING" | "BLOCKED" | "INCOMPLETE_INFORMATION";
export type AllergyStatus = "ALLERGY_PRESENT" | "NO_KNOWN_ALLERGIES_RECORDED" | "ALLERGY_STATUS_UNKNOWN";
export type AllergySeverity = "UNKNOWN" | "MILD" | "MODERATE" | "SEVERE";

export type SafetyRuleCondition = {
  field: "PATIENT_REFERENCE_PRESENT" | "ALLERGY_STATUS" | "MEDICATION_ID" | "PROTOCOL_ID" | "FORMULATION_ID" | "CALCULATION_STATUS";
  operator: "IS" | "IS_NOT" | "IN";
  value: string | boolean | readonly string[];
};

export type SafetyRule = {
  ruleId: string;
  ruleName: string;
  ruleCategory: SafetyRuleCategory;
  description: string;
  severity: SafetySeverity;
  applicableMedicationIds: string[];
  applicableProtocolIds: string[];
  conditions: SafetyRuleCondition[];
  action: { message: string; severity: SafetySeverity };
  sourceReferences: SourceReference[];
  verificationStatus: VerificationStatus;
  version: string;
  lastReviewedAt: string | null;
};

export type AllergyEntry = {
  allergyId: string;
  patientReference?: string;
  substanceName: string;
  reactionDescription?: string;
  severity: AllergySeverity;
  verificationStatus: VerificationStatus;
  recordedAt: string;
};

export type AllergyInformation = {
  status: AllergyStatus;
  entries: AllergyEntry[];
};

export type ContraindicationRecord = {
  medicationId: string;
  contraindication: string;
  applicablePatientConditions: string[];
  severity: SafetySeverity;
  sourceReferences: SourceReference[];
  verificationStatus: VerificationStatus;
};

export type DrugInteractionRecord = {
  medicationA: string;
  medicationB: string;
  interactionDescription: string;
  severity: SafetySeverity;
  recommendedAction: string;
  sourceReferences: SourceReference[];
  verificationStatus: VerificationStatus;
};

export type SafetyPolicy = {
  unknownAllergyStatus: "BLOCK" | "INCOMPLETE";
  unverifiedAllergyEntry: "WARNING" | "BLOCK";
};

export const defaultSafetyPolicy: SafetyPolicy = {
  unknownAllergyStatus: "INCOMPLETE",
  unverifiedAllergyEntry: "WARNING",
};

export type PatientSafetyInput = Partial<import("../patient/types").Measurement> & {
  reference?: string;
  age: PatientAge | null | undefined;
  weightKg: number | null | undefined;
  heightCm?: number;
};

export type ClinicalSafetyInput = {
  patient: PatientSafetyInput;
  medication: MedicationRecord | null | undefined;
  formulation: CalculationFormulation | null | undefined;
  protocol: DosageProtocol | null | undefined;
  calculationResult?: CalculationResult | null;
  allergyInformation?: AllergyInformation | null;
  safetyRules?: readonly SafetyRule[];
  contraindications?: readonly ContraindicationRecord[];
  interactions?: readonly DrugInteractionRecord[];
  policy?: SafetyPolicy;
  evaluationId?: string;
  evaluationTimestamp?: string;
};

export type SafetyIssue = {
  code: string;
  severity: SafetySeverity;
  message: string;
  ruleId?: string;
};

export type SafetyEvaluationResult = {
  calculationId?: string;
  evaluationId: string;
  evaluationTimestamp: string;
  overallStatus: SafetyEvaluationStatus;
  blockingIssues: SafetyIssue[];
  warnings: SafetyIssue[];
  informationalMessages: SafetyIssue[];
  evaluatedRuleIds: string[];
  skippedUnverifiedRuleIds: string[];
  patientReference?: string;
  medicationReference?: string;
  protocolReference?: string;
  protocolVersion?: string;
  explanation: string;
};
