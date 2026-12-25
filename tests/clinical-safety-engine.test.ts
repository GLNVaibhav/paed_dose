import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateDose } from "../src/modules/calculator/engine";
import { canProceedToNextStage, evaluateClinicalSafety } from "../src/modules/safety/engine";
import type { AllergyInformation, ClinicalSafetyInput, SafetyRule } from "../src/modules/safety/types";
import { measured, syntheticPerDoseProtocol, syntheticRequest, syntheticUnverifiedMedication, syntheticVerifiedMedication } from "./fixtures/calculator-fixtures";

const syntheticCalculation = calculateDose(syntheticRequest);
const noKnownAllergies: AllergyInformation = { status: "NO_KNOWN_ALLERGIES_RECORDED", entries: [] };
const unknownAllergies: AllergyInformation = { status: "ALLERGY_STATUS_UNKNOWN", entries: [] };

function baseInput(overrides: Partial<ClinicalSafetyInput> = {}): ClinicalSafetyInput {
  return {
    patient: { ...measured, reference: "synthetic-patient", age: { years: 4, months: 0, days: 0 }, weightKg: 10 },
    medication: syntheticVerifiedMedication,
    formulation: syntheticRequest.formulation,
    protocol: syntheticPerDoseProtocol,
    calculationResult: syntheticCalculation,
    allergyInformation: noKnownAllergies,
    safetyRules: [],
    evaluationId: "synthetic-evaluation",
    evaluationTimestamp: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("deterministic clinical safety engine", () => {
  it("passes configured checks for verified synthetic inputs only", () => {
    const result = evaluateClinicalSafety(baseInput());
    assert.equal(result.overallStatus, "APPROVED_FOR_NEXT_STAGE");
    assert.equal(canProceedToNextStage(result), true);
    assert.match(result.explanation, /not clinical or prescribing approval/);
  });

  it("blocks unverified medication and protocol records", () => {
    const medicationResult = evaluateClinicalSafety(baseInput({ medication: syntheticUnverifiedMedication }));
    assert.equal(medicationResult.overallStatus, "BLOCKED");
    assert.equal(medicationResult.blockingIssues.some((issue) => issue.code === "UNVERIFIED_MEDICATION"), true);
    const protocolResult = evaluateClinicalSafety(baseInput({ protocol: { ...syntheticPerDoseProtocol, verificationStatus: "UNDER_REVIEW" } }));
    assert.equal(protocolResult.overallStatus, "BLOCKED");
    assert.equal(protocolResult.blockingIssues.some((issue) => issue.code === "UNVERIFIED_PROTOCOL"), true);
  });

  it("blocks missing or invalid patient weight and age", () => {
    const result = evaluateClinicalSafety(baseInput({ patient: { reference: "synthetic-patient", age: null, weightKg: null } }));
    assert.equal(result.overallStatus, "BLOCKED");
    assert.equal(result.blockingIssues.some((issue) => issue.code === "MISSING_PATIENT_WEIGHT"), true);
    assert.equal(result.blockingIssues.some((issue) => issue.code === "MISSING_PATIENT_AGE"), true);
  });

  it("distinguishes unknown allergy status from no known allergies", () => {
    const unknown = evaluateClinicalSafety(baseInput({ allergyInformation: unknownAllergies }));
    assert.equal(unknown.overallStatus, "INCOMPLETE_INFORMATION");
    assert.equal(canProceedToNextStage(unknown), false);
    const noneRecorded = evaluateClinicalSafety(baseInput({ allergyInformation: noKnownAllergies }));
    assert.equal(noneRecorded.overallStatus, "APPROVED_FOR_NEXT_STAGE");
    assert.equal(noneRecorded.informationalMessages.some((issue) => issue.code === "NO_KNOWN_ALLERGIES_RECORDED"), true);
  });

  it("warns when an allergy entry is unverified without representing it as confirmed", () => {
    const result = evaluateClinicalSafety(baseInput({ allergyInformation: { status: "ALLERGY_PRESENT", entries: [{ allergyId: "synthetic-allergy", substanceName: "synthetic substance", severity: "UNKNOWN", verificationStatus: "UNVERIFIED", recordedAt: "2026-01-01" }] } }));
    assert.equal(result.overallStatus, "WARNING");
    assert.equal(result.warnings.some((issue) => issue.code === "UNVERIFIED_ALLERGY_ENTRY"), true);
  });

  it("evaluates verified blocking rules and skips unverified rules", () => {
    const blockingRule: SafetyRule = { ruleId: "synthetic-blocking-rule", ruleName: "Synthetic blocking rule", ruleCategory: "ALLERGY", description: "Synthetic test only", severity: "BLOCKING", applicableMedicationIds: [], applicableProtocolIds: [], conditions: [{ field: "ALLERGY_STATUS", operator: "IS", value: "ALLERGY_PRESENT" }], action: { severity: "BLOCKING", message: "Synthetic blocking rule triggered." }, sourceReferences: syntheticPerDoseProtocol.sourceReferences, verificationStatus: "VERIFIED", version: "1.0", lastReviewedAt: "2026-01-01" };
    const result = evaluateClinicalSafety(baseInput({ allergyInformation: { status: "ALLERGY_PRESENT", entries: [] }, safetyRules: [blockingRule] }));
    assert.equal(result.overallStatus, "BLOCKED");
    assert.deepEqual(result.evaluatedRuleIds, ["synthetic-blocking-rule"]);
    const unverifiedRule = { ...blockingRule, ruleId: "synthetic-unverified-rule", verificationStatus: "UNDER_REVIEW" as const };
    const skipped = evaluateClinicalSafety(baseInput({ safetyRules: [unverifiedRule] }));
    assert.equal(skipped.overallStatus, "APPROVED_FOR_NEXT_STAGE");
    assert.deepEqual(skipped.skippedUnverifiedRuleIds, ["synthetic-unverified-rule"]);
  });

  it("separates warning and blocking rule outcomes", () => {
    const warningRule: SafetyRule = { ruleId: "synthetic-warning-rule", ruleName: "Synthetic warning rule", ruleCategory: "MISSING_INFORMATION", description: "Synthetic test only", severity: "WARNING", applicableMedicationIds: [], applicableProtocolIds: [], conditions: [], action: { severity: "WARNING", message: "Synthetic warning rule triggered." }, sourceReferences: syntheticPerDoseProtocol.sourceReferences, verificationStatus: "VERIFIED", version: "1.0", lastReviewedAt: "2026-01-01" };
    const result = evaluateClinicalSafety(baseInput({ safetyRules: [warningRule] }));
    assert.equal(result.overallStatus, "WARNING");
    assert.equal(result.warnings[0]?.ruleId, "synthetic-warning-rule");
  });

  it("blocks incompatible formulations and missing protocol sources", () => {
    const incompatible = evaluateClinicalSafety(baseInput({ formulation: { ...syntheticRequest.formulation, formulationId: "unsupported" } }));
    assert.equal(incompatible.overallStatus, "BLOCKED");
    assert.equal(incompatible.blockingIssues.some((issue) => issue.code === "INCOMPATIBLE_FORMULATION"), true);
    const missingSource = evaluateClinicalSafety(baseInput({ protocol: { ...syntheticPerDoseProtocol, sourceReferences: [] } }));
    assert.equal(missingSource.overallStatus, "BLOCKED");
    assert.equal(missingSource.blockingIssues.some((issue) => issue.code === "MISSING_PROTOCOL_SOURCES"), true);
  });

  it("blocks archived records and preserves multiple simultaneous issues", () => {
    const archived = evaluateClinicalSafety(baseInput({ medication: { ...syntheticVerifiedMedication, verificationStatus: "ARCHIVED" }, protocol: { ...syntheticPerDoseProtocol, verificationStatus: "ARCHIVED" }, formulation: null, allergyInformation: unknownAllergies }));
    assert.equal(archived.overallStatus, "BLOCKED");
    assert.equal(archived.blockingIssues.some((issue) => issue.code === "ARCHIVED_MEDICATION"), true);
    assert.equal(archived.blockingIssues.some((issue) => issue.code === "ARCHIVED_PROTOCOL"), true);
    assert.equal(archived.blockingIssues.some((issue) => issue.code === "MISSING_FORMULATION"), true);
  });

  it("integrates M4 results without allowing them to bypass safety", () => {
    const failedCalculation = evaluateClinicalSafety(baseInput({ calculationResult: { ...syntheticCalculation, validationStatus: "BLOCKED" } }));
    assert.equal(failedCalculation.overallStatus, "BLOCKED");
    const successfulCalculation = evaluateClinicalSafety(baseInput());
    assert.equal(successfulCalculation.informationalMessages.some((issue) => issue.code === "CALCULATION_REVIEW_REQUIRED"), true);
  });

  it("produces deterministic repeated evaluations when audit inputs are fixed", () => {
    const first = evaluateClinicalSafety(baseInput());
    const second = evaluateClinicalSafety(baseInput());
    assert.deepEqual(first, second);
  });
});

it("cannot reuse a calculation for another encounter or strength", () => {
  const patient = { ...baseInput().patient, weightKg: 11 };
  const changed = evaluateClinicalSafety(baseInput({ patient }));
  assert.ok(changed.blockingIssues.some(reason => reason.code === "CALCULATION_CONTEXT_MISMATCH"));
  const changedForm = evaluateClinicalSafety(baseInput({ formulation: { ...syntheticRequest.formulation, concentrationMgPerMl: 1 } }));
  assert.equal(changedForm.overallStatus, "BLOCKED");
  assert.equal(evaluateClinicalSafety(baseInput({ calculationResult: null })).overallStatus, "BLOCKED");
});

it("contradictory allergy entries cannot pass as a negative history", () => {
  const result = evaluateClinicalSafety(baseInput({ allergyInformation: {
    status: "NO_KNOWN_ALLERGIES_RECORDED",
    entries: [{ allergyId: "synthetic", substanceName: "Synthetic", severity: "UNKNOWN", verificationStatus: "VERIFIED", recordedAt: "2026-01-01" }],
  } }));
  assert.equal(result.overallStatus, "BLOCKED");
  assert.ok(result.blockingIssues.some(reason => reason.code === "CONFLICTING_ALLERGY_HISTORY"));
});

it("contraindication data cannot be silently ignored in an otherwise passing assessment", () => {
  const result = evaluateClinicalSafety(baseInput({ contraindications: [{
    medicationId: syntheticVerifiedMedication.id, contraindication: "Synthetic test only", applicablePatientConditions: [],
    severity: "BLOCKING", sourceReferences: syntheticPerDoseProtocol.sourceReferences, verificationStatus: "VERIFIED",
  }] }));
  assert.equal(result.overallStatus, "BLOCKED");
  assert.ok(result.blockingIssues.some(issue => issue.code === "REVIEW_UNRESOLVED_CLINICAL_RECORDS"));
});
