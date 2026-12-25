import { eligibleMeasurement } from "../patient/validation";
import type { CalculationFormulation, DosageProtocol } from "@/modules/calculator/types";
import type { MedicationRecord } from "@/modules/medication/types";
import type { AllergyInformation, ClinicalSafetyInput, PatientSafetyInput, SafetyIssue, SafetyRule } from "@/modules/safety/types";

export function validatePatientSafetyInput(patient: PatientSafetyInput, protocol?: DosageProtocol | null): SafetyIssue[] {
  const issues: SafetyIssue[] = [];
  if (patient.weightKg === null || patient.weightKg === undefined) issues.push({ code: "MISSING_PATIENT_WEIGHT", severity: "BLOCKING", message: "Patient weight is required; no default or estimate is substituted." });
  else if (!Number.isFinite(patient.weightKg) || patient.weightKg <= 0) issues.push({ code: "INVALID_PATIENT_WEIGHT", severity: "BLOCKING", message: "Patient weight must be a positive finite value in kilograms." });
  if (!patient.age) issues.push({ code: "MISSING_PATIENT_AGE", severity: "BLOCKING", message: "Patient age is required; no default or estimate is substituted." });
  else if (patient.age.years === null || patient.age.months === null || !Number.isInteger(patient.age.years) || !Number.isInteger(patient.age.months) || patient.age.years < 0 || patient.age.months < 0 || patient.age.months > 11) issues.push({ code: "INVALID_PATIENT_AGE", severity: "BLOCKING", message: "Patient age must contain non-negative whole years and 0–11 whole months." });
  if (!eligibleMeasurement(patient, patient.weightKg, patient.age)) {
    issues.push({ code: "PATIENT_EVIDENCE_REQUIRED", severity: "BLOCKING", message: "Recheck measured weight, DOB, derived age and encounter times." });
  }
  if (protocol?.permittedAgeRange && patient.age && patient.age.years !== null && patient.age.months !== null && Number.isInteger(patient.age.years) && Number.isInteger(patient.age.months)) {
    const ageMonths = patient.age.years * 12 + patient.age.months;
    if (ageMonths < protocol.permittedAgeRange.minimumMonths || ageMonths > protocol.permittedAgeRange.maximumMonths) issues.push({ code: "PATIENT_AGE_OUT_OF_RANGE", severity: "BLOCKING", message: "Patient age is outside the verified protocol’s permitted range." });
  }
  if (protocol?.permittedWeightRange && typeof patient.weightKg === "number" && Number.isFinite(patient.weightKg) && (patient.weightKg < protocol.permittedWeightRange.minimumKg || patient.weightKg > protocol.permittedWeightRange.maximumKg)) issues.push({ code: "PATIENT_WEIGHT_OUT_OF_RANGE", severity: "BLOCKING", message: "Patient weight is outside the verified protocol’s permitted range." });
  return issues;
}

export function validateMedicationSafety(medication: MedicationRecord | null | undefined, formulation: CalculationFormulation | null | undefined, protocol: DosageProtocol | null | undefined): SafetyIssue[] {
  const issues: SafetyIssue[] = [];
  if (!medication) return [{ code: "MISSING_MEDICATION", severity: "BLOCKING", message: "Medication record is required." }];
  if (medication.verificationStatus === "ARCHIVED") issues.push({ code: "ARCHIVED_MEDICATION", severity: "BLOCKING", message: "Archived medication records cannot proceed." });
  else if (medication.verificationStatus !== "VERIFIED") issues.push({ code: "UNVERIFIED_MEDICATION", severity: "BLOCKING", message: "Medication is not clinically verified and cannot proceed." });
  if (!formulation) issues.push({ code: "MISSING_FORMULATION", severity: "BLOCKING", message: "A selected formulation is required." });
  if (protocol && formulation && (!Array.isArray(protocol.supportedFormulations) || !Array.isArray(protocol.permittedRoutes)))
    issues.push({ code: "INCOMPLETE_FORMULATION_METADATA", severity: "BLOCKING", message: "Protocol formulation metadata is incomplete." });
  else if (protocol && formulation) {
    const supported = protocol.supportedFormulations.some((entry) => entry.formulationId === formulation.formulationId && entry.dosageForm === formulation.dosageForm && entry.administrationRoute === formulation.administrationRoute);
    if (!supported) issues.push({ code: "INCOMPATIBLE_FORMULATION", severity: "BLOCKING", message: "Selected formulation and route are not supported by the protocol." });
    if (!protocol.permittedRoutes.includes(formulation.administrationRoute)) issues.push({ code: "INCOMPATIBLE_ROUTE", severity: "BLOCKING", message: "Selected administration route is not permitted by the protocol." });
  }
  return issues;
}

export function validateProtocolSafety(protocol: DosageProtocol | null | undefined, medication: MedicationRecord | null | undefined): SafetyIssue[] {
  const issues: SafetyIssue[] = [];
  if (!protocol) return [{ code: "MISSING_PROTOCOL", severity: "BLOCKING", message: "A dosage protocol is required." }];
  if (protocol.verificationStatus === "ARCHIVED") issues.push({ code: "ARCHIVED_PROTOCOL", severity: "BLOCKING", message: "Archived dosage protocols cannot proceed." });
  else if (protocol.verificationStatus !== "VERIFIED") issues.push({ code: "UNVERIFIED_PROTOCOL", severity: "BLOCKING", message: "Dosage protocol is not clinically verified and cannot proceed." });
  if (!protocol.protocolId?.trim() || !protocol.protocolVersion?.trim()) issues.push({ code: "UNIDENTIFIABLE_PROTOCOL", severity: "BLOCKING", message: "Protocol id and version are required for traceability." });
  if (!protocol.sourceReferences?.length) issues.push({ code: "MISSING_PROTOCOL_SOURCES", severity: "BLOCKING", message: "Protocol source references are required." });
  if (!protocol.lastReviewedAt) issues.push({ code: "MISSING_PROTOCOL_REVIEW_DATE", severity: "BLOCKING", message: "Protocol review date is required." });
  if (medication && protocol.medicationId !== medication.id) issues.push({ code: "PROTOCOL_MEDICATION_MISMATCH", severity: "BLOCKING", message: "Protocol does not identify the selected medication." });
  return issues;
}

export function validateAllergyInformation(allergyInformation: AllergyInformation | null | undefined, policy: ClinicalSafetyInput["policy"]): SafetyIssue[] {
  if (allergyInformation && (!Array.isArray(allergyInformation.entries) ||
      !["ALLERGY_PRESENT", "NO_KNOWN_ALLERGIES_RECORDED", "ALLERGY_STATUS_UNKNOWN"].includes(allergyInformation.status)))
    return [{ code: "INVALID_ALLERGY_HISTORY", severity: "BLOCKING", message: "Resolve inconsistent or missing allergy data." }];
  if (!allergyInformation || allergyInformation.status === "ALLERGY_STATUS_UNKNOWN") return [{ code: "ALLERGY_STATUS_UNKNOWN", severity: policy?.unknownAllergyStatus === "BLOCK" ? "BLOCKING" : "WARNING", message: "Allergy status is unknown; it must not be interpreted as no known allergies." }];
  if (allergyInformation.status === "NO_KNOWN_ALLERGIES_RECORDED") return [{ code: "NO_KNOWN_ALLERGIES_RECORDED", severity: "INFORMATION", message: "No known allergies have been recorded; this does not prove absence of allergy." }];
  const issues: SafetyIssue[] = [{ code: "ALLERGY_PRESENT", severity: "WARNING", message: "An allergy is recorded; no medication-allergy match is inferred without a verified rule." }];
  allergyInformation.entries.filter((entry) => entry.verificationStatus !== "VERIFIED").forEach((entry) => issues.push({ code: "UNVERIFIED_ALLERGY_ENTRY", severity: policy?.unverifiedAllergyEntry === "BLOCK" ? "BLOCKING" : "WARNING", message: `Allergy entry for ${entry.substanceName} is not clinically verified; it is not represented as confirmed.` }));
  return issues;
}

export function validateCalculationSafety(calculationResult: ClinicalSafetyInput["calculationResult"]): SafetyIssue[] {
  if (!calculationResult) return [{ code: "MISSING_CALCULATION", severity: "BLOCKING", message: "Safety requires a calculation to evaluate." }];
  if (calculationResult.validationStatus !== "SUCCESS") return [{ code: "CALCULATION_NOT_SUCCESSFUL", severity: "BLOCKING", message: "The calculation result did not pass its own validation and cannot proceed through safety evaluation." }];
  return [{ code: "CALCULATION_REVIEW_REQUIRED", severity: "INFORMATION", message: "A successful calculation is not clinical approval; safety evaluation remains required." }];
}

export function ruleApplies(rule: SafetyRule, input: ClinicalSafetyInput): boolean {
  const medicationId = input.medication?.id;
  const protocolId = input.protocol?.protocolId;
  if (rule.applicableMedicationIds.length && (!medicationId || !rule.applicableMedicationIds.includes(medicationId))) return false;
  if (rule.applicableProtocolIds.length && (!protocolId || !rule.applicableProtocolIds.includes(protocolId))) return false;
  return rule.conditions.every((condition) => {
    const actual = condition.field === "PATIENT_REFERENCE_PRESENT" ? Boolean(input.patient.reference) : condition.field === "ALLERGY_STATUS" ? input.allergyInformation?.status : condition.field === "MEDICATION_ID" ? medicationId : condition.field === "PROTOCOL_ID" ? protocolId : condition.field === "FORMULATION_ID" ? input.formulation?.formulationId : input.calculationResult?.validationStatus;
    if (condition.operator === "IS") return actual === condition.value;
    if (condition.operator === "IS_NOT") return actual !== condition.value;
    return Array.isArray(condition.value) && typeof actual === "string" && condition.value.includes(actual);
  });
}
