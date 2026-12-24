import type { CalculationErrorCode, CalculationFormulation, CalculationRequest, DosageProtocol, BlockingReason } from "@/modules/calculator/types";

export type ValidationResult = { valid: true; blockingReasons: [] } | { valid: false; blockingReasons: BlockingReason[] };

function issue(code: CalculationErrorCode, message: string): BlockingReason { return { code, message }; }

export function validateCalculationRequest(request: CalculationRequest): ValidationResult {
  const reasons: BlockingReason[] = [];
  if (request.patientWeightKg === null || request.patientWeightKg === undefined) reasons.push(issue("MISSING_WEIGHT", "Patient weight is required."));
  else if (!Number.isFinite(request.patientWeightKg) || request.patientWeightKg <= 0) reasons.push(issue("INVALID_WEIGHT", "Patient weight must be a positive finite number in kilograms."));
  const age = request.patientAge;
  if (!age) reasons.push(issue("MISSING_AGE", "Patient age is required for protocol boundary validation."));
  else if (age.years === null || age.months === null || !Number.isInteger(age.years) || !Number.isInteger(age.months) || age.years < 0 || age.months < 0 || age.months > 11) reasons.push(issue("INVALID_AGE", "Patient age must contain non-negative whole years and 0–11 whole months."));
  if (!request.protocol) reasons.push(issue("PROTOCOL_UNAVAILABLE", "No dosage protocol is available for this medication."));
  else reasons.push(...validateProtocol(request.protocol, request.medication.id, request.formulation));
  return reasons.length ? { valid: false, blockingReasons: reasons } : { valid: true, blockingReasons: [] };
}

export function validateProtocol(protocol: DosageProtocol, medicationId: string, formulation: CalculationFormulation): BlockingReason[] {
  const reasons: BlockingReason[] = [];
  if (!protocol.protocolId.trim() || !protocol.protocolVersion.trim() || protocol.medicationId !== medicationId) reasons.push(issue("INVALID_PROTOCOL", "Protocol identity or medication association is invalid."));
  if (protocol.verificationStatus !== "VERIFIED") reasons.push(issue("UNVERIFIED_PROTOCOL", "The dosage protocol is not clinically verified and cannot be used by the calculation engine."));
  if (protocol.verificationStatus === "VERIFIED" && (protocol.sourceReferences.length === 0 || !protocol.lastReviewedAt)) reasons.push(issue("INVALID_PROTOCOL", "A verified protocol must include source references and a review date."));
  if (protocol.prescribedDoseUnit !== "mg") reasons.push(issue("UNSUPPORTED_UNIT", "Only mg-based protocol values are supported by this engine."));
  if (!Number.isFinite(protocol.prescribedDoseValue) || protocol.prescribedDoseValue <= 0) reasons.push(issue("INVALID_DOSE_VALUE", "Protocol dose value must be a positive finite number."));
  if (protocol.maximumSingleDose && protocol.maximumSingleDose.unit !== "mg") reasons.push(issue("UNSUPPORTED_UNIT", "Maximum single dose must be expressed in mg."));
  if (protocol.maximumDailyDose && protocol.maximumDailyDose.unit !== "mg") reasons.push(issue("UNSUPPORTED_UNIT", "Maximum daily dose must be expressed in mg."));
  if (!Number.isInteger(protocol.frequency.dosesPerDay) || protocol.frequency.dosesPerDay <= 0) reasons.push(issue("INVALID_FREQUENCY", "Protocol frequency must specify a positive whole number of doses per day."));
  if (protocol.permittedRoutes.length === 0 || !protocol.permittedRoutes.includes(formulation.administrationRoute)) reasons.push(issue("UNSUPPORTED_ROUTE", "The requested administration route is not permitted by the protocol."));
  const supportedFormulation = protocol.supportedFormulations.find((entry) => entry.formulationId === formulation.formulationId && entry.dosageForm === formulation.dosageForm && entry.administrationRoute === formulation.administrationRoute);
  if (!supportedFormulation) reasons.push(issue("UNSUPPORTED_FORMULATION", "The requested formulation is not supported by the protocol."));
  else if (supportedFormulation.concentrationMgPerMl !== undefined && formulation.concentrationMgPerMl !== undefined && supportedFormulation.concentrationMgPerMl !== formulation.concentrationMgPerMl) reasons.push(issue("UNSUPPORTED_FORMULATION", "The requested concentration does not match the protocol’s supported formulation."));
  else if (supportedFormulation.tabletStrengthMg !== undefined && formulation.tabletStrengthMg !== undefined && supportedFormulation.tabletStrengthMg !== formulation.tabletStrengthMg) reasons.push(issue("UNSUPPORTED_FORMULATION", "The requested tablet strength does not match the protocol’s supported formulation."));
  if (!protocol.roundingPolicy) reasons.push(issue("ROUNDING_POLICY_MISSING", "The protocol has no configured rounding policy."));
  return reasons;
}

export function validatePatientBoundaries(request: CalculationRequest, protocol: DosageProtocol): BlockingReason[] {
  const reasons: BlockingReason[] = [];
  const ageMonths = (request.patientAge?.years ?? 0) * 12 + (request.patientAge?.months ?? 0);
  if (ageMonths < protocol.permittedAgeRange.minimumMonths || ageMonths > protocol.permittedAgeRange.maximumMonths) reasons.push(issue("AGE_OUT_OF_RANGE", "Patient age falls outside the protocol’s permitted age range."));
  if ((request.patientWeightKg ?? 0) < protocol.permittedWeightRange.minimumKg || (request.patientWeightKg ?? 0) > protocol.permittedWeightRange.maximumKg) reasons.push(issue("WEIGHT_OUT_OF_RANGE", "Patient weight falls outside the protocol’s permitted weight range."));
  return reasons;
}

export function validateMedicationVerification(medicationStatus: CalculationRequest["medication"]["verificationStatus"]): BlockingReason[] {
  return medicationStatus === "VERIFIED" ? [] : [issue("UNVERIFIED_MEDICATION", "The medication record is not clinically verified and cannot enter a calculation workflow.")];
}
