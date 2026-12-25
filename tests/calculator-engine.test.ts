import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { convertMgToMl, convertMgToTablets } from "../src/modules/calculator/conversions";
import { calculateDose } from "../src/modules/calculator/engine";
import { applyRounding } from "../src/modules/calculator/rounding";
import type { DosageProtocol } from "../src/modules/calculator/types";
import { syntheticDailyProtocol, syntheticFixedProtocol, syntheticPerDoseProtocol, syntheticRequest, syntheticUnverifiedMedication } from "./fixtures/calculator-fixtures";

describe("deterministic dosage calculation engine", () => {
  it("calculates a synthetic per-dose protocol without premature rounding", () => {
    const result = calculateDose(syntheticRequest);
    assert.equal(result.validationStatus, "SUCCESS");
    assert.equal(result.unroundedDoseMg, 20);
    assert.equal(result.calculatedDoseMg, 20);
    assert.equal(result.dailyDoseMg, 40);
    assert.equal(result.protocolVersion, "synthetic-1.0");
  });

  it("distinguishes daily-dose protocols from per-dose protocols", () => {
    const result = calculateDose({ ...syntheticRequest, protocol: syntheticDailyProtocol });
    assert.equal(result.validationStatus, "SUCCESS");
    assert.equal(result.dailyDoseMg, 200);
    assert.equal(result.individualDoseMg, 100);
  });

  it("supports fixed-dose protocols as a per-dose value", () => {
    const result = calculateDose({ ...syntheticRequest, protocol: syntheticFixedProtocol });
    assert.equal(result.validationStatus, "SUCCESS");
    assert.equal(result.individualDoseMg, 40);
    assert.equal(result.dailyDoseMg, 80);
  });

  it("converts liquid volume only with an explicit concentration", () => {
    const result = calculateDose({ ...syntheticRequest, conversion: { type: "LIQUID_VOLUME" } });
    assert.equal(result.liquidVolumeMl, 2);
    assert.equal(convertMgToMl(20, 10), 2);
    const blocked = calculateDose({ ...syntheticRequest, formulation: { ...syntheticRequest.formulation, concentrationMgPerMl: undefined }, conversion: { type: "LIQUID_VOLUME" } });
    assert.equal(blocked.validationStatus, "BLOCKED");
    assert.equal(blocked.blockingReasons[0]?.code, "MISSING_CONCENTRATION");
  });

  it("converts whole tablets and rejects unsplittable fractions", () => {
    const whole = calculateDose({ ...syntheticRequest, formulation: { formulationId: "synthetic-tablet", dosageForm: "TABLET", administrationRoute: "ORAL", tabletStrengthMg: 20, tabletSplitting: "NOT_PERMITTED" }, conversion: { type: "TABLET_QUANTITY" } });
    assert.equal(whole.tabletQuantity, 1);
    const fractional = calculateDose({ ...syntheticRequest, patientWeightKg: 7.5, formulation: { formulationId: "synthetic-tablet", dosageForm: "TABLET", administrationRoute: "ORAL", tabletStrengthMg: 20, tabletSplitting: "NOT_PERMITTED" }, conversion: { type: "TABLET_QUANTITY" } });
    assert.equal(fractional.validationStatus, "BLOCKED");
    assert.equal(fractional.blockingReasons[0]?.code, "UNSUPPORTED_FORMULATION");
    assert.throws(() => convertMgToTablets(10, 20, "NOT_PERMITTED"));
  });

  it("blocks maximum single and daily dose violations without clamping", () => {
    const singleLimit: DosageProtocol = { ...syntheticPerDoseProtocol, maximumSingleDose: { value: 15, unit: "mg" } };
    const singleResult = calculateDose({ ...syntheticRequest, protocol: singleLimit });
    assert.equal(singleResult.validationStatus, "BLOCKED");
    assert.equal(singleResult.calculatedDoseMg, 20);
    assert.equal(singleResult.blockingReasons[0]?.code, "MAX_SINGLE_DOSE_EXCEEDED");
    const dailyLimit: DosageProtocol = { ...syntheticPerDoseProtocol, maximumDailyDose: { value: 30, unit: "mg" } };
    const dailyResult = calculateDose({ ...syntheticRequest, protocol: dailyLimit });
    assert.equal(dailyResult.validationStatus, "BLOCKED");
    assert.equal(dailyResult.dailyDoseMg, 40);
    assert.equal(dailyResult.blockingReasons[0]?.code, "MAX_DAILY_DOSE_EXCEEDED");
  });

  it("rejects invalid weight, missing concentration, and boundary violations", () => {
    const invalid = calculateDose({ ...syntheticRequest, patientWeightKg: 0 });
    assert.equal(invalid.validationStatus, "INVALID_INPUT");
    assert.equal(invalid.blockingReasons[0]?.code, "INVALID_WEIGHT");
    const overWeight = calculateDose({ ...syntheticRequest, patientWeightKg: 101 });
    assert.equal(overWeight.validationStatus, "BLOCKED");
    assert.equal(overWeight.blockingReasons[0]?.code, "WEIGHT_OUT_OF_RANGE");
    const overAge = calculateDose({ ...syntheticRequest, patientAge: { years: 19, months: 0, days: 0 } });
    assert.equal(overAge.validationStatus, "BLOCKED");
    assert.equal(overAge.blockingReasons[0]?.code, "AGE_OUT_OF_RANGE");
  });

  it("rejects unverified medication and protocol records", () => {
    const medicationResult = calculateDose({ ...syntheticRequest, medication: syntheticUnverifiedMedication });
    assert.equal(medicationResult.validationStatus, "PROTOCOL_UNAVAILABLE");
    assert.equal(medicationResult.blockingReasons[0]?.code, "UNVERIFIED_MEDICATION");
    const protocolResult = calculateDose({ ...syntheticRequest, protocol: { ...syntheticPerDoseProtocol, verificationStatus: "UNDER_REVIEW" } });
    assert.equal(protocolResult.validationStatus, "PROTOCOL_UNAVAILABLE");
    assert.equal(protocolResult.blockingReasons.some((reason) => reason.code === "UNVERIFIED_PROTOCOL"), true);
  });

  it("records and applies the configured rounding policy", () => {
    assert.equal(applyRounding(10.126, { mode: "DECIMAL_PLACES", precision: 2, description: "two places" }), 10.13);
    const result = calculateDose({ ...syntheticRequest, patientWeightKg: 10.123 });
    assert.equal(result.unroundedDoseMg, 20.246);
    assert.equal(result.calculatedDoseMg, 20.25);
    assert.equal(result.roundingInformation?.policy.description, "Synthetic test output rounded to two decimal places.");
  });

  it("blocks protocols without a rounding policy or with incompatible formulations", () => {
    const noRounding = calculateDose({ ...syntheticRequest, protocol: { ...syntheticPerDoseProtocol, roundingPolicy: null } });
    assert.equal(noRounding.validationStatus, "INVALID_INPUT");
    assert.equal(noRounding.blockingReasons[0]?.code, "ROUNDING_POLICY_MISSING");
    const unsupported = calculateDose({ ...syntheticRequest, formulation: { ...syntheticRequest.formulation, formulationId: "unknown-formulation" } });
    assert.equal(unsupported.validationStatus, "INVALID_INPUT");
    assert.equal(unsupported.blockingReasons[0]?.code, "UNSUPPORTED_FORMULATION");
  });
});
