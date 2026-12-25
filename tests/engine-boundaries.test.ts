import assert from "node:assert/strict";
import test from "node:test";
import { calculateDose } from "../src/modules/calculator/engine";
import { evaluateClinicalSafety } from "../src/modules/safety/engine";
import { syntheticRequest as request, syntheticDailyProtocol, syntheticFixedProtocol, measured } from "./fixtures/calculator-fixtures";

test("M4 and M5 both reject missing, stale or conflicting measurement evidence", () => {
  for (const measurement of [undefined, { ...measured, measuredAt: "2025-12-31T23:59" }, { ...measured, dateOfBirth: "2021-12-31" }]) {
    const m4 = calculateDose({ ...request, measurement });
    assert.ok(m4.blockingReasons.some(x => x.code === "PATIENT_EVIDENCE_REQUIRED"));
    const m5 = evaluateClinicalSafety({ ...request, patient: { ...measurement, age: request.patientAge, weightKg: request.patientWeightKg }, calculationResult: calculateDose(request) });
    assert.ok(m5.blockingIssues.some(x => x.code === "PATIENT_EVIDENCE_REQUIRED"));
  }
});

test("sum of rounded administrations, not rounded theoretical day, drives the daily limit", () => {
  const protocol = { ...syntheticDailyProtocol, prescribedDoseValue: 0.378,
    frequency: { dosesPerDay: 3, label: "Synthetic" }, roundingPolicy: { mode: "DECIMAL_PLACES" as const, precision: 1, description: "test" },
    maximumDailyDose: { value: 3.85, unit: "mg" as const } };
  const result = calculateDose({ ...request, protocol });
  assert.equal(result.unroundedDailyDoseMg, 3.78);
  assert.equal(result.dailyDoseMg, 3.9);
  assert.equal(result.validationStatus, "BLOCKED");
  assert.equal(result.blockingReasons[0].code, "ROUNDING_EXCEEDS_MAXIMUM");
  assert.equal(calculateDose({ ...request, protocol: { ...protocol, maximumDailyDose: { value: 3.9, unit: "mg" } } }).validationStatus, "SUCCESS");
});

test("a raw excess remains blocked even when the rounded result would fit", () => {
  const result = calculateDose({ ...request, protocol: { ...syntheticFixedProtocol, prescribedDoseValue: 1.004, maximumSingleDose: { value: 1, unit: "mg" } } });
  assert.equal(result.validationStatus, "BLOCKED");
  assert.equal(result.blockingReasons[0].code, "MAX_SINGLE_DOSE_EXCEEDED");
});

test("malformed protocol data and splitting overrides fail closed", () => {
  for (const patch of [
    { doseBasis: "UNKNOWN" }, { frequency: null }, { frequency: { dosesPerDay: 0 } },
    { maximumDailyDose: { value: NaN, unit: "mg" } }, { roundingPolicy: { mode: "UNKNOWN", step: 1 } },
    { roundingPolicy: { mode: "STEP", step: 100 } }, { permittedWeightRange: null },
    { sourceReferences: [] }, { supportedFormulations: [] },
    { supportedFormulations: [{ ...request.formulation, concentrationMgPerMl: undefined }] },
  ]) {
    assert.notEqual(calculateDose({ ...request, protocol: { ...request.protocol, ...patch } as typeof request.protocol }).validationStatus, "SUCCESS", JSON.stringify(patch));
  }
  const formulation = { ...request.protocol.supportedFormulations[1], tabletSplitting: "PERMITTED" as const };
  assert.notEqual(calculateDose({ ...request, formulation, conversion: { type: "TABLET_QUANTITY" } }).validationStatus, "SUCCESS");
});

test("audit inputs survive edits and denied attempts, and IDs do not encode weight", () => {
  const attempt = structuredClone({ ...request, calculationId: undefined });
  const result = calculateDose(attempt);
  attempt.protocol.frequency.dosesPerDay = 9;
  assert.equal(result.inputs?.protocol?.frequency.dosesPerDay, 2);
  assert.deepEqual(result.inputs?.measurement, measured);
  assert.deepEqual(result.inputs?.protocol?.sourceReferences, request.protocol.sourceReferences);
  assert.notEqual(result.calculationId, calculateDose(attempt).calculationId);
  assert.equal(calculateDose({ ...request, patientWeightKg: null }).inputs?.patientWeightKg, null);
});

test("inexact liquid volume, repeating NONE split and rounded-to-zero doses cannot leak through", () => {
  const product = { ...request.formulation, concentrationMgPerMl: 3 };
  const result = calculateDose({ ...request, formulation: product,
    protocol: { ...request.protocol, supportedFormulations: [product] }, conversion: { type: "LIQUID_VOLUME" } });
  assert.equal(result.validationStatus, "BLOCKED");
  assert.equal(result.liquidVolumeMl, undefined);
  const split = calculateDose({ ...request, protocol: { ...syntheticDailyProtocol,
    frequency: { dosesPerDay: 3, label: "test" }, roundingPolicy: { mode: "NONE", description: "test" } } });
  assert.equal(split.validationStatus, "BLOCKED");
});

test("unknown fields cannot substitute default strengths or collapse routes", () => {
  for (const formulation of [{ ...request.formulation, tabletStrengthMg: 20 }, { ...request.formulation, administrationRoute: "" }]) {
    assert.notEqual(calculateDose({ ...request, formulation }).validationStatus, "SUCCESS");
  }
  const protocol = { ...request.protocol, supportedFormulations: [request.formulation, { ...request.formulation, concentrationMgPerMl: 20 }] };
  assert.notEqual(calculateDose({ ...request, protocol }).validationStatus, "SUCCESS");
});

test("incomplete limits, untraceable verification, non-active reviews and impossible chronology are blocked", () => {
  for (const protocol of [{ ...request.protocol, maximumDailyDose: null }, { ...request.protocol, maximumSingleDose: null },
    { ...request.protocol, lifecycleStatus: "APPROVED" }, { ...request.protocol, sourceReferences: [{ id: "", sourceName: "unknown" }] }]) {
    assert.notEqual(calculateDose({ ...request, protocol }).validationStatus, "SUCCESS");
  }
  assert.notEqual(calculateDose({ ...request, medication: { ...request.medication, sourceReferenceIds: [] } }).validationStatus, "SUCCESS");
  assert.notEqual(calculateDose({ ...request, calculationTimestamp: "2025-12-31T23:59:00.000Z" }).validationStatus, "SUCCESS");
});

test("bad patient confirmation, unknown conversion, future calculation timestamp and missing product metadata are not repaired", () => {
  for (const patch of [
    { measurement: { ...measured, weightSource: "ESTIMATED" } },
    { conversion: { type: "UNKNOWN" } },
    { calculationTimestamp: "2099-01-01T00:00:00Z" },
    { protocol: { ...request.protocol, frequency: { dosesPerDay: 2, label: "" } } },
    { protocol: { ...request.protocol, sourceReferences: undefined } },
  ]) {
    assert.notEqual(calculateDose({ ...request, ...patch } as typeof request).validationStatus, "SUCCESS");
  }
});

test("fractional tablet arithmetic requires the exact product-specific fraction and never guesses a split", () => {
  const product = { ...request.protocol.supportedFormulations[1], tabletSplitting: "PERMITTED" as const };
  const calculate = (formulation: typeof product) => calculateDose({ ...request, patientWeightKg: 5, formulation,
    protocol: { ...request.protocol, supportedFormulations: [formulation] }, conversion: { type: "TABLET_QUANTITY" } });
  assert.equal(calculate(product).validationStatus, "BLOCKED");
  const half = { ...product, permittedTabletFractions: [0.5] };
  assert.equal(calculate(half).tabletQuantity, 0.5);
  assert.equal(calculate({ ...half, permittedTabletFractions: [0.25] }).validationStatus, "BLOCKED");
});

test("missing protocol remains unavailable, not a fixed or weight-based default", () => {
  const denied = calculateDose({ ...request, protocol: null });
  assert.equal(denied.validationStatus, "PROTOCOL_UNAVAILABLE");
  assert.equal(denied.calculatedDoseMg, undefined);
  assert.ok(denied.blockingReasons.some(issue => issue.code === "PROTOCOL_UNAVAILABLE"));
});
