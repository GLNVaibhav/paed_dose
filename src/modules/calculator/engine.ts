import { convertMgToMl, convertMgToTablets } from "@/modules/calculator/conversions";
import { applyRounding } from "@/modules/calculator/rounding";
import type { BlockingReason, CalculationRequest, CalculationResult, DosageProtocol } from "@/modules/calculator/types";
import { validateCalculationRequest, validateMedicationVerification, validatePatientBoundaries } from "@/modules/calculator/validation";

function resultBase(request: CalculationRequest, status: CalculationResult["validationStatus"], blockingReasons: BlockingReason[] = []): CalculationResult {
  return {
    calculationId: request.calculationId ?? `calculation-${request.protocol?.protocolId ?? "unavailable"}-${request.patientWeightKg ?? "missing"}`,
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
  const medicationIssues = validateMedicationVerification(request.medication.verificationStatus);
  if (medicationIssues.length) return { ...resultBase(request, "PROTOCOL_UNAVAILABLE", medicationIssues), warnings: ["No calculation is available for an unverified medication record."] };

  const requestValidation = validateCalculationRequest(request);
  if (!requestValidation.valid) {
    const unavailable = requestValidation.blockingReasons.some((reason) => reason.code === "PROTOCOL_UNAVAILABLE" || reason.code === "UNVERIFIED_PROTOCOL");
    return resultBase(request, unavailable ? "PROTOCOL_UNAVAILABLE" : "INVALID_INPUT", requestValidation.blockingReasons);
  }
  const protocol = request.protocol as DosageProtocol;
  const boundaryIssues = validatePatientBoundaries(request, protocol);
  if (boundaryIssues.length) return resultBase(request, "BLOCKED", boundaryIssues);

  const weight = request.patientWeightKg as number;
  const frequency = protocol.frequency.dosesPerDay;
  const rawPerDose = protocol.doseBasis === "MG_PER_KG_PER_DOSE" ? weight * protocol.prescribedDoseValue : protocol.doseBasis === "MG_PER_KG_PER_DAY" ? (weight * protocol.prescribedDoseValue) / frequency : protocol.prescribedDoseValue;
  const rawDailyDose = protocol.doseBasis === "MG_PER_KG_PER_DAY" ? weight * protocol.prescribedDoseValue : rawPerDose * frequency;
  const policy = protocol.roundingPolicy;
  if (!policy) return resultBase(request, "BLOCKED", [{ code: "ROUNDING_POLICY_MISSING", message: "The protocol has no configured rounding policy." }]);

  let roundedPerDose: number;
  let roundedDailyDose: number;
  try {
    roundedPerDose = applyRounding(rawPerDose, policy);
    roundedDailyDose = applyRounding(rawDailyDose, policy);
  } catch (error) {
    return resultBase(request, "BLOCKED", [{ code: "ROUNDING_POLICY_MISSING", message: error instanceof Error ? error.message : "Rounding policy is invalid." }]);
  }

  const result: CalculationResult = { ...resultBase(request, "SUCCESS"), doseBasis: protocol.doseBasis, calculatedDoseMg: roundedPerDose, unroundedDoseMg: rawPerDose, individualDoseMg: roundedPerDose, dailyDoseMg: roundedDailyDose, unroundedDailyDoseMg: rawDailyDose, roundingInformation: { policy, unroundedDoseMg: rawPerDose, roundedDoseMg: roundedPerDose } };
  const maxIssues = validateMaximums(protocol, rawPerDose, rawDailyDose, roundedPerDose, roundedDailyDose);
  if (maxIssues.length) return { ...result, validationStatus: "BLOCKED", blockingReasons: maxIssues, warnings: ["The original calculated result is preserved for auditability and must not be treated as an actionable dose."] };

  if (request.conversion?.type === "LIQUID_VOLUME") {
    if (request.formulation.dosageForm !== "LIQUID") return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "UNSUPPORTED_FORMULATION", message: "Liquid volume conversion requires a liquid formulation." }] };
    if (request.formulation.concentrationMgPerMl === undefined) return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "MISSING_CONCENTRATION", message: "Liquid volume conversion requires an explicit concentration in mg/mL." }] };
    if (request.formulation.concentrationMgPerMl <= 0 || !Number.isFinite(request.formulation.concentrationMgPerMl)) return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "INVALID_CONCENTRATION", message: "Concentration must be a positive finite value in mg/mL." }] };
    result.liquidVolumeMl = convertMgToMl(roundedPerDose, request.formulation.concentrationMgPerMl);
  }
  if (request.conversion?.type === "TABLET_QUANTITY") {
    if (request.formulation.dosageForm !== "TABLET") return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "UNSUPPORTED_FORMULATION", message: "Tablet quantity conversion requires a tablet formulation." }] };
    if (request.formulation.tabletStrengthMg === undefined) return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "MISSING_TABLET_STRENGTH", message: "Tablet quantity conversion requires an explicit tablet strength." }] };
    try { result.tabletQuantity = convertMgToTablets(roundedPerDose, request.formulation.tabletStrengthMg, request.formulation.tabletSplitting); } catch (error) { return { ...result, validationStatus: "BLOCKED", blockingReasons: [{ code: "UNSUPPORTED_FORMULATION", message: error instanceof Error ? error.message : "Tablet conversion is not permitted." }] }; }
  }
  return result;
}

function validateMaximums(protocol: DosageProtocol, rawPerDose: number, rawDailyDose: number, roundedPerDose: number, roundedDailyDose: number): BlockingReason[] {
  const reasons: BlockingReason[] = [];
  if (protocol.maximumSingleDose && rawPerDose > protocol.maximumSingleDose.value) reasons.push({ code: "MAX_SINGLE_DOSE_EXCEEDED", message: `Calculated single dose ${rawPerDose} mg exceeds the configured maximum of ${protocol.maximumSingleDose.value} mg.` });
  if (protocol.maximumDailyDose && rawDailyDose > protocol.maximumDailyDose.value) reasons.push({ code: "MAX_DAILY_DOSE_EXCEEDED", message: `Calculated daily dose ${rawDailyDose} mg exceeds the configured maximum of ${protocol.maximumDailyDose.value} mg.` });
  if (protocol.maximumSingleDose && roundedPerDose > protocol.maximumSingleDose.value && rawPerDose <= protocol.maximumSingleDose.value) reasons.push({ code: "ROUNDING_EXCEEDS_MAXIMUM", message: "Output rounding would exceed the configured maximum single dose; the result is blocked." });
  if (protocol.maximumDailyDose && roundedDailyDose > protocol.maximumDailyDose.value && rawDailyDose <= protocol.maximumDailyDose.value) reasons.push({ code: "ROUNDING_EXCEEDS_MAXIMUM", message: "Output rounding would exceed the configured maximum daily dose; the result is blocked." });
  return reasons;
}
