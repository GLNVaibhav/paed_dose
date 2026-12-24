import type { CalculationFormulation, CalculationResult, DosageProtocol } from "@/modules/calculator/types";
import type { Medication, MedicationRecord, Formulation } from "@/modules/medication/types";
import type { Patient } from "@/modules/patient/types";
import type { ProtocolDraft, ClinicalSource } from "@/modules/protocol/types";
import type { SafetyEvaluationResult } from "@/modules/safety/types";

export type ResultSafetyDisplayStatus = "BLOCKED" | "WARNING" | "PASSED" | "NOT_EVALUATED";
export type ResultInput = {
  patient: Patient | null;
  medication: Medication | MedicationRecord | null;
  formulation: Formulation | CalculationFormulation | null;
  protocol: ProtocolDraft | DosageProtocol | null;
  protocolSources?: readonly ClinicalSource[];
  calculationResult: CalculationResult | null;
  safetyEvaluation: SafetyEvaluationResult | null;
};

export type ResultIssue = { code: string; message: string };
export type ProtocolTraceability = { id?: string; version?: string; status?: string; indication?: string; sourceNames: string[]; approvalEvidence?: string; reviewer?: string; activationInformation?: string };
export type ResultsViewModel = {
  patient: { reference?: string; age: string; weight?: string; height?: string };
  medication: { genericName?: string; brandNames: string; verificationStatus?: string; formulation?: string; route?: string; sources: string[] };
  calculation: { status: string; dose?: string; dailyDose?: string; administrationQuantity?: string; route?: string; frequency?: string; duration?: string; timestamp?: string; protocolId?: string; protocolVersion?: string };
  safety: { status: ResultSafetyDisplayStatus; blockingIssues: ResultIssue[]; warnings: ResultIssue[]; missingInformation: ResultIssue[]; evaluatedRuleIds: string[]; skippedUnverifiedRuleIds: string[] };
  protocol: ProtocolTraceability;
  blockingReasons: string[];
  canPrint: boolean;
};
