import type Decimal from "decimal.js";
import { convertMgToMl, convertMgToTablets } from "@/modules/calculator/conversions";
import { Amount, applyRounding, exactNumber } from "@/modules/calculator/rounding";
import type { BlockingReason, CalculationRequest, CalculationResult, DosageProtocol } from "@/modules/calculator/types";
import { validateCalculationRequest, validateMedicationVerification, validatePatientBoundaries } from "@/modules/calculator/validation";

function resultBase(request: CalculationRequest, status: CalculationResult["validationStatus"], blockingReasons: BlockingReason[] = []): CalculationResult {
  return {
    inputs: request,
    calculationId: request.calculationId ?? crypto.randomUUID(),
    patientReference: request.patientReference,
    medicationReference: request.medication.id,
    protocolReference: request.protocol?.protocolId,
    protocolVersion: request.protocol?.protocolVersion,
    inputWeightKg: request.patientWeightKg ?? undefined,
    validationStatus: status,
    blockingReasons,
    warnings: [],
    calculationTimestamp: request.calculationTimestamp ?? new Date().toISOString(),
  };
}

export function calculateDose(request: CalculationRequest): CalculationResult {
  request = structuredClone(request);
  const medicationIssues = validateMedicationVerification(request.medication.verificationStatus);
  if (medicationIssues.length) return { ...resultBase(request, "PROTOCOL_UNAVAILABLE", medicationIssues), warnings: ["No calculation is available for an unverified medication record."] };

  const requestValidation = validateCalculationRequest(request);
  if (!requestValidation.valid) {
    const missingStrength = requestValidation.blockingReasons.some(r => r.code === "MISSING_CONCENTRATION" || r.code === "MISSING_TABLET_STRENGTH");
    const unavailable = requestValidation.blockingReasons.some((reason) => reason.code === "PROTOCOL_UNAVAILABLE" || reason.code === "UNVERIFIED_PROTOCOL");
    return resultBase(request, unavailable ? "PROTOCOL_UNAVAILABLE" : missingStrength ? "BLOCKED" : "INVALID_INPUT", requestValidation.blockingReasons);
  }
  const protocol = request.protocol as DosageProtocol;
  const boundaryIssues = validatePatientBoundaries(request, protocol);
  if (boundaryIssues.length) return resultBase(request, "BLOCKED", boundaryIssues);

  const weight = request.patientWeightKg as number;
  const frequency = protocol.frequency.dosesPerDay;
  const value = new Amount(protocol.prescribedDoseValue);
  const amount = protocol.doseBasis === "FIXED_DOSE" ? value : value.times(weight);
  const perDay = protocol.doseBasis === "MG_PER_KG_PER_DAY";
  const single = perDay ? amount.div(frequency) : amount;
  const daily = perDay ? amount : amount.times(frequency);
  const rawPerDose = single.toNumber();
  const rawDailyDose = daily.toNumber();
  const policy = protocol.roundingPolicy;
  if (!policy) return resultBase(request, "BLOCKED", [{ code: "ROUNDING_POLICY_MISSING", message: "The protocol has no configured rounding policy." }]);

  let roundedPerDose: number;
  let roundedDailyDose: number;
  try {
    roundedPerDose = applyRounding(single, policy);
    // The delivered day is the sum of the rounded administrations, never an
    // independent rounding of the raw daily amount.
    roundedDailyDose = exactNumber(new Amount(roundedPerDose).times(frequency));
    if (![rawPerDose, rawDailyDose, roundedPerDose, roundedDailyDose].every(n => n > 0 && Number.isFinite(n)))
      throw new Error("Non-positive or unrepresentable dose after rounding.");
  } catch (error) {
    return resultBase(request, "BLOCKED", [{ code: "ROUNDING_POLICY_MISSING", message: error instanceof Error ? error.message : "Rounding policy is invalid." }]);
  }

  const result: CalculationResult = { ...resultBase(request, "SUCCESS"), doseBasis: protocol.doseBasis, calculatedDoseMg: roundedPerDose, unroundedDoseMg: rawPerDose, individualDoseMg: roundedPerDose, dailyDoseMg: roundedDailyDose, unroundedDailyDoseMg: rawDailyDose, roundingInformation: { policy, unroundedDoseMg: rawPerDose, roundedDoseMg: roundedPerDose } };
  const maxIssues = validateMaximums(protocol, single, daily, roundedPerDose, roundedDailyDose);
  if (maxIssues.length) return { ...result, validationStatus: "BLOCKED", blockingReasons: maxIssues, warnings: ["The original calculated result is preserved for auditability and must not be treated as an actionable dose."] };

  if (request.conversion?.type === "LIQUID_VOLUME") {
    if (request.formulation.dosageForm !== "LIQUID") return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "UNSUPPORTED_FORMULATION", message: "Liquid volume conversion requires a liquid formulation." }] };
    if (request.formulation.concentrationMgPerMl === undefined) return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "MISSING_CONCENTRATION", message: "Liquid volume conversion requires an explicit concentration in mg/mL." }] };
    if (request.formulation.concentrationMgPerMl <= 0 || !Number.isFinite(request.formulation.concentrationMgPerMl)) return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "INVALID_CONCENTRATION", message: "Concentration must be a positive finite value in mg/mL." }] };
    try { result.liquidVolumeMl = convertMgToMl(roundedPerDose, request.formulation.concentrationMgPerMl); }
    catch { return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "INVALID_CONCENTRATION", message: "Volume cannot be represented without a reviewed volume policy." }] }; }
  }
  if (request.conversion?.type === "TABLET_QUANTITY") {
    if (request.formulation.dosageForm !== "TABLET") return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "UNSUPPORTED_FORMULATION", message: "Tablet quantity conversion requires a tablet formulation." }] };
    if (request.formulation.tabletStrengthMg === undefined) return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "MISSING_TABLET_STRENGTH", message: "Tablet quantity conversion requires an explicit tablet strength." }] };
    try { result.tabletQuantity = convertMgToTablets(roundedPerDose, request.formulation.tabletStrengthMg, request.formulation.tabletSplitting, request.formulation.permittedTabletFractions); } catch (error) { return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "UNSUPPORTED_FORMULATION", message: error instanceof Error ? error.message : "Tablet conversion is not permitted." }] }; }
  }
  return result;
}

function validateMaximums(protocol: DosageProtocol, rawPerDose: Decimal, rawDailyDose: Decimal, roundedPerDose: number, roundedDailyDose: number): BlockingReason[] {
  const reasons: BlockingReason[] = [];
  if (protocol.maximumSingleDose && (protocol.doseBasis === "MG_PER_KG_PER_DAY" ? rawDailyDose.gt(new Amount(protocol.maximumSingleDose.value).times(protocol.frequency.dosesPerDay)) : rawPerDose.gt(protocol.maximumSingleDose.value))) reasons.push({ code: "MAX_SINGLE_DOSE_EXCEEDED", message: "Calculated single amount exceeds the reviewed maximum." });
  if (protocol.maximumDailyDose && rawDailyDose.gt(protocol.maximumDailyDose.value)) reasons.push({ code: "MAX_DAILY_DOSE_EXCEEDED", message: "Calculated daily amount exceeds the reviewed maximum." });
  if (protocol.maximumSingleDose && roundedPerDose > protocol.maximumSingleDose.value && rawPerDose.lte(protocol.maximumSingleDose.value)) reasons.push({ code: "ROUNDING_EXCEEDS_MAXIMUM", message: "Output rounding would exceed the configured maximum single dose; the result is blocked." });
  if (protocol.maximumDailyDose && roundedDailyDose > protocol.maximumDailyDose.value && rawDailyDose.lte(protocol.maximumDailyDose.value)) reasons.push({ code: "ROUNDING_EXCEEDS_MAXIMUM", message: "Output rounding would exceed the configured maximum daily dose; the result is blocked." });
  return reasons;
}
