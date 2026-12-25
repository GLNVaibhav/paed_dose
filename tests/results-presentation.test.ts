import { measured } from "./fixtures/calculator-fixtures";
import assert from "node:assert/strict";
import test from "node:test";
import { buildResultsViewModel, canPrintResults } from "@/modules/results/presentation";
import type { ResultInput } from "@/modules/results/types";
import type { DosageProtocol } from "@/modules/calculator/types";

const medication = {
  id: "synthetic-medication",
  genericName: "Synthetic medication",
  brandNames: ["Verified test brand"],
  category: "Fever & Pain" as const,
  therapeuticClass: "Synthetic class",
  description: "Test only",
  formulations: [],
  administrationRoutes: ["oral"],
  contraindicationReference: null,
  sourceReferenceIds: [],
  verificationStatus: "VERIFIED" as const,
  lastReviewedAt: "2026-01-01",
  sourceReferences: [
    { id: "source-test", sourceName: "Synthetic source", sourceUrl: "https://example.test/source" },
  ],
};
const protocol: DosageProtocol = {
  protocolId: "synthetic-protocol",
  protocolVersion: "1.0.0",
  medicationId: medication.id,
  indicationId: "synthetic-indication",
  doseBasis: "FIXED_DOSE",
  prescribedDoseValue: 1,
  prescribedDoseUnit: "mg",
  frequency: { dosesPerDay: 1, label: "synthetic frequency" },
  maximumSingleDose: null,
  maximumDailyDose: null,
  permittedAgeRange: { minimumMonths: 0, maximumMonths: 216 },
  permittedWeightRange: { minimumKg: 1, maximumKg: 100 },
  permittedRoutes: ["oral"],
  supportedFormulations: [
    {
      formulationId: "synthetic-formulation",
      dosageForm: "OTHER",
      administrationRoute: "oral",
      tabletSplitting: "NOT_PERMITTED",
    },
  ],
  roundingPolicy: { mode: "NONE", description: "Synthetic policy" },
  sourceReferences: medication.sourceReferences,
  verificationStatus: "VERIFIED",
  lastReviewedAt: "2026-01-01",
};
const calculation = {
  calculationId: "calculation-1",
  medicationReference: medication.id,
  protocolReference: protocol.protocolId,
  protocolVersion: protocol.protocolVersion,
  inputWeightKg: 10,
  doseBasis: "FIXED_DOSE" as const,
  calculatedDoseMg: 1,
  individualDoseMg: 1,
  dailyDoseMg: 1,
  validationStatus: "SUCCESS" as const,
  blockingReasons: [],
  warnings: [],
  calculationTimestamp: "2026-01-01T00:00:00.000Z",
};
const safety = {
  evaluationId: "safety-1",
  evaluationTimestamp: "2026-01-01T00:00:00.000Z",
  overallStatus: "APPROVED_FOR_NEXT_STAGE" as const,
  blockingIssues: [],
  warnings: [],
  informationalMessages: [],
  evaluatedRuleIds: ["rule-test"],
  skippedUnverifiedRuleIds: [],
  explanation: "Synthetic test only",
};
const baseInput: ResultInput = {
  patient: {
    ...measured,
    reference: "Test-01",
    age: { years: 4, months: 0, days: 0 },
    weightKg: 10,
    heightCm: 100,
  },
  medication,
  formulation: {
    formulationId: "synthetic-formulation",
    dosageForm: "OTHER",
    administrationRoute: "oral",
    tabletSplitting: "NOT_PERMITTED",
  },
  protocol,
  calculationResult: calculation,
  safetyEvaluation: safety,
};
const activeProtocol = { ...protocol, lifecycleStatus: "ACTIVE" as const, sourceIds: ["source-test"] };
const activeInput: ResultInput = {
  ...baseInput,
  protocol: activeProtocol,
  protocolSources: [
    {
      sourceId: "source-test",
      sourceName: "Synthetic approved source",
      issuingOrganisation: "Synthetic test fixture",
      sourceType: "GOVERNMENT_GUIDELINE" as const,
      publicationTitle: "Synthetic source",
      accessDate: "2026-01-01",
      quality: "ACCEPTABLE" as const,
    },
  ],
};

test("retains traceability but never releases an unbound synthetic result", () => {
  const model = buildResultsViewModel(baseInput);
  assert.equal(model.calculation.dose, undefined);
  assert.equal(model.patient.age, "4 years, 0 days");
  assert.equal(model.protocol.version, "1.0.0");
  assert.equal(model.safety.status, "BLOCKED");
  assert.equal(
    model.canPrint,
    false,
    "M4 protocol type has no M6.5 ACTIVE lifecycle, so printing must remain blocked",
  );
  const forged = buildResultsViewModel(activeInput);
  assert.equal(forged.canPrint, false, "Caller-supplied ACTIVE is not a qualified release");
  assert.equal(forged.calculation.dose, undefined);
  assert.equal(forged.calculation.dailyDose, undefined);
  assert.equal(forged.calculation.administrationQuantity, undefined);
});

test("missing calculation is not evaluated and cannot print", () => {
  const model = buildResultsViewModel({ ...baseInput, calculationResult: null, safetyEvaluation: null });
  assert.equal(model.calculation.status, "NOT_EVALUATED");
  assert.equal(model.safety.status, "NOT_EVALUATED");
  assert.equal(canPrintResults({ ...baseInput, calculationResult: null, safetyEvaluation: null }), false);
  assert.ok(model.blockingReasons.some((reason) => reason.includes("No calculation result")));
});

test("blocked calculation or M5 safety status cannot print", () => {
  const blockedCalculation = {
    ...calculation,
    validationStatus: "BLOCKED" as const,
    blockingReasons: [{ code: "UNVERIFIED_PROTOCOL" as const, message: "Synthetic protocol blocked" }],
  };
  const blocked = buildResultsViewModel({ ...baseInput, calculationResult: blockedCalculation });
  assert.equal(blocked.safety.status, "BLOCKED");
  assert.equal(blocked.canPrint, false);
  const blockedSafety = buildResultsViewModel({
    ...baseInput,
    safetyEvaluation: {
      ...safety,
      overallStatus: "BLOCKED" as const,
      blockingIssues: [
        {
          code: "UNVERIFIED_MEDICATION",
          severity: "BLOCKING" as const,
          message: "Synthetic medication blocked",
        },
      ],
    },
  });
  assert.equal(blockedSafety.safety.status, "BLOCKED");
  assert.equal(blockedSafety.canPrint, false);
});

test("unverified medication and inactive protocol remain unavailable", () => {
  const model = buildResultsViewModel({
    ...baseInput,
    medication: { ...medication, verificationStatus: "UNVERIFIED" },
    protocol: { ...protocol, verificationStatus: "UNVERIFIED" },
  });
  assert.equal(model.canPrint, false);
  assert.ok(model.blockingReasons.some((reason) => reason.includes("VERIFIED medication")));
  assert.ok(model.blockingReasons.some((reason) => reason.includes("ACTIVE approved protocol")));
});

test("caller lifecycle claims cannot revalidate an expired or withdrawn result for display or print", () => {
  for (const overrides of [
    { expiresAt: Date.now() - 1 },
    { withdrawnAt: Date.now() },
    { revokedAt: Date.now() },
    { expiresAt: Date.now() + 60000, withdrawnAt: null, revokedAt: null, activationAuthorized: true },
  ]) {
    const input = { ...activeInput, protocol: { ...activeProtocol, ...overrides } };
    const model = buildResultsViewModel(input);
    assert.equal(model.protocol.activationInformation, "Not active");
    assert.notEqual(model.protocol.status, "ACTIVE");
    assert.equal(model.calculation.dose, undefined);
    assert.equal(model.calculation.dailyDose, undefined);
    assert.equal(model.calculation.administrationQuantity, undefined);
    assert.equal(model.calculation.frequency, undefined);
    assert.equal(model.canPrint, false);
    assert.equal(canPrintResults(input), false);
  }
});
