import type { ClinicalSafetyInput, SafetyEvaluationResult, SafetyIssue, SafetyRule } from "@/modules/safety/types";
import { defaultSafetyPolicy } from "@/modules/safety/types";
import { ruleApplies, validateAllergyInformation, validateCalculationSafety, validateMedicationSafety, validatePatientSafetyInput, validateProtocolSafety } from "@/modules/safety/validation";

export function evaluateClinicalSafety(input: ClinicalSafetyInput): SafetyEvaluationResult {
  const blockingIssues: SafetyIssue[] = [];
  const warnings: SafetyIssue[] = [];
  const informationalMessages: SafetyIssue[] = [];
  const addIssues = (issues: SafetyIssue[]) => issues.forEach((issue) => {
    if (issue.severity === "BLOCKING") blockingIssues.push(issue);
    else if (issue.severity === "WARNING") warnings.push(issue);
    else informationalMessages.push(issue);
  });

  const policy = input.policy ?? defaultSafetyPolicy;
  addIssues(validatePatientSafetyInput(input.patient, input.protocol));
  addIssues(validateMedicationSafety(input.medication, input.formulation, input.protocol));
  addIssues(validateProtocolSafety(input.protocol, input.medication));
  addIssues(validateAllergyInformation(input.allergyInformation, policy));
  addIssues(validateCalculationSafety(input.calculationResult));

  const calc = input.calculationResult;
  if (input.contraindications?.length || input.interactions?.length)
    blockingIssues.push({ code: "REVIEW_UNRESOLVED_CLINICAL_RECORDS", severity: "BLOCKING", message: "Review the supplied interaction and contraindication records. This software cannot resolve them automatically." });
  const original = calc?.inputs;
  const patient = input.patient;
  if (calc && (!original || original.measurement?.weightSource !== patient.weightSource ||
      JSON.stringify(original.patientAge) !== JSON.stringify(patient.age) || calc.patientReference !== patient.reference ||
      calc.inputWeightKg !== patient.weightKg || calc.medicationReference !== input.medication?.id ||
      calc.protocolReference !== input.protocol?.protocolId || calc.protocolVersion !== input.protocol?.protocolVersion ||
      original.measurement?.dateOfBirth !== patient.dateOfBirth || original.measurement?.measuredAt !== patient.measuredAt ||
      original.measurement?.encounterAt !== patient.encounterAt ||
      JSON.stringify(original.medication) !== JSON.stringify(input.medication) ||
      JSON.stringify(original.formulation) !== JSON.stringify(input.formulation) ||
      JSON.stringify(original.protocol) !== JSON.stringify(input.protocol))) {
    blockingIssues.push({ code: "CALCULATION_CONTEXT_MISMATCH", severity: "BLOCKING", message: "Recalculate after changing patient, formulation or protocol." });
  }

  const evaluatedRuleIds: string[] = [];
  const skippedUnverifiedRuleIds: string[] = [];
  (input.safetyRules ?? []).forEach((rule) => {
    if (rule.verificationStatus !== "VERIFIED") {
      skippedUnverifiedRuleIds.push(rule.ruleId);
      return;
    }
    if (!rule.sourceReferences.length || !rule.version || !rule.lastReviewedAt) {
      blockingIssues.push({ code: "INVALID_VERIFIED_SAFETY_RULE", severity: "BLOCKING", message: `Verified safety rule ${rule.ruleId} is missing traceability metadata.`, ruleId: rule.ruleId });
      evaluatedRuleIds.push(rule.ruleId);
      return;
    }
    if (!ruleApplies(rule, input)) return;
    evaluatedRuleIds.push(rule.ruleId);
    const triggered: SafetyIssue = { code: "VERIFIED_RULE_TRIGGERED", severity: rule.action.severity, message: rule.action.message, ruleId: rule.ruleId };
    addIssues([triggered]);
  });

  if (input.allergyInformation?.status === "NO_KNOWN_ALLERGIES_RECORDED" && input.allergyInformation.entries?.length)
    blockingIssues.push({ code: "CONFLICTING_ALLERGY_HISTORY", severity: "BLOCKING", message: "Allergy history conflicts with the recorded entries." });
  const hasUnknownAllergy = warnings.some((issue) => issue.code === "ALLERGY_STATUS_UNKNOWN") || informationalMessages.some((issue) => issue.code === "ALLERGY_STATUS_UNKNOWN");
  const overallStatus = blockingIssues.length ? "BLOCKED" : (hasUnknownAllergy ? "INCOMPLETE_INFORMATION" : (warnings.length ? "WARNING" : "APPROVED_FOR_NEXT_STAGE"));
  return {
    calculationId: calc?.calculationId,
    evaluationId: input.evaluationId ?? crypto.randomUUID(),
    evaluationTimestamp: input.evaluationTimestamp ?? new Date().toISOString(),
    overallStatus,
    blockingIssues,
    warnings,
    informationalMessages,
    evaluatedRuleIds,
    skippedUnverifiedRuleIds,
    patientReference: input.patient.reference,
    medicationReference: input.medication?.id,
    protocolReference: input.protocol?.protocolId,
    protocolVersion: input.protocol?.protocolVersion,
    explanation: explanationFor(overallStatus),
  };
}

export function canProceedToNextStage(result: SafetyEvaluationResult): boolean {
  return result.overallStatus === "APPROVED_FOR_NEXT_STAGE";
}

function explanationFor(status: SafetyEvaluationResult["overallStatus"]): string {
  if (status === "BLOCKED") return "One or more blocking safety conditions were detected. No actionable result may proceed.";
  if (status === "INCOMPLETE_INFORMATION") return "Required safety information is incomplete. No actionable result may proceed until it is resolved.";
  if (status === "WARNING") return "Safety evaluation completed with warnings requiring qualified professional review.";
  return "Configured safety checks passed for the next software stage only; this is not clinical or prescribing approval.";
}
