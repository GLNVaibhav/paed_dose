import { eligibleMeasurement } from "../patient/validation";
import type { CalculationErrorCode, CalculationFormulation, CalculationRequest, DosageProtocol, BlockingReason } from "@/modules/calculator/types";

export type ValidationResult = { valid: true; blockingReasons: [] } | { valid: false; blockingReasons: BlockingReason[] };

function issue(code: CalculationErrorCode, message: string): BlockingReason { return { code, message }; }

export function validateCalculationRequest(request: CalculationRequest): ValidationResult {
  const reasons: BlockingReason[] = [];
  if (request.calculationTimestamp !== undefined && (!Number.isFinite(Date.parse(request.calculationTimestamp)) ||
      (request.measurement?.encounterAt && Date.parse(request.calculationTimestamp) < Date.parse(request.measurement.encounterAt + ":00+05:30"))))
    reasons.push(issue("PATIENT_EVIDENCE_REQUIRED", "Capture a valid calculation time at or after the encounter."));
  if (request.patientWeightKg === null || request.patientWeightKg === undefined) reasons.push(issue("MISSING_WEIGHT", "Patient weight is required."));
  else if (!Number.isFinite(request.patientWeightKg) || request.patientWeightKg <= 0) reasons.push(issue("INVALID_WEIGHT", "Patient weight must be a positive finite number in kilograms."));
  const age = request.patientAge;
  if (!age) reasons.push(issue("MISSING_AGE", "Patient age is required for protocol boundary validation."));
  else if (age.years === null || age.months === null || !Number.isInteger(age.years) || !Number.isInteger(age.months) || age.years < 0 || age.months < 0 || age.months > 11) reasons.push(issue("INVALID_AGE", "Patient age must contain non-negative whole years and 0–11 whole months."));
  if (request.calculationTimestamp !== undefined && Date.parse(request.calculationTimestamp) > Date.now())
    reasons.push(issue("PATIENT_EVIDENCE_REQUIRED", "Calculation time cannot be in the future."));
  if (!request.formulation || (request.conversion && !["LIQUID_VOLUME", "TABLET_QUANTITY"].includes(request.conversion.type))) {
    reasons.push(issue("UNSUPPORTED_FORMULATION", "A supported formulation and conversion are required."));
  } else if (!request.protocol) reasons.push(issue("PROTOCOL_UNAVAILABLE", "No dosage protocol is available for this medication."));
  else reasons.push(...validateProtocol(request.protocol, request.medication.id, request.formulation));
  if (request.medication.verificationStatus === "VERIFIED" &&
      (!request.medication.lastReviewedAt || !Number.isFinite(Date.parse(request.medication.lastReviewedAt)) ||
       !request.medication.sourceReferenceIds?.length || request.medication.sourceReferenceIds.some(id => !id?.trim())))
    reasons.push(issue("UNVERIFIED_MEDICATION", "Missing medication evidence or review date."));
  return reasons.length ? { valid: false, blockingReasons: reasons } : { valid: true, blockingReasons: [] };
}

export function validateProtocol(protocol: DosageProtocol, medicationId: string, formulation: CalculationFormulation): BlockingReason[] {
  const reasons: BlockingReason[] = [];
  const ages = protocol.permittedAgeRange;
  const weights = protocol.permittedWeightRange;
  if (!ages || !weights || !Number.isSafeInteger(ages.minimumMonths) || !Number.isSafeInteger(ages.maximumMonths) ||
      ages.minimumMonths < 0 || ages.minimumMonths > ages.maximumMonths || !Number.isFinite(weights.minimumKg) ||
      !Number.isFinite(weights.maximumKg) || weights.minimumKg <= 0 || weights.minimumKg > weights.maximumKg) {
    reasons.push(issue("INVALID_PROTOCOL", "Complete, ordered age and weight boundaries are required."));
  }
  if (!["MG_PER_KG_PER_DOSE", "MG_PER_KG_PER_DAY", "FIXED_DOSE"].includes(protocol.doseBasis) || !protocol.indicationId?.trim())
    reasons.push(issue("INVALID_PROTOCOL", "An explicit supported dose basis and indication are required."));
  for (const limit of [protocol.maximumSingleDose, protocol.maximumDailyDose]) {
    if (!limit || limit.unit !== "mg" || !Number.isFinite(limit.value) || limit.value <= 0)
      reasons.push(issue("INVALID_PROTOCOL", "Explicit positive single and daily mg limits are required."));
  }
  if (typeof protocol.frequency?.label !== "string" || !protocol.frequency.label.trim() || !Number.isSafeInteger(protocol.frequency?.dosesPerDay) || protocol.frequency.dosesPerDay <= 0)
    reasons.push(issue("INVALID_FREQUENCY", "An explicit frequency label and whole daily count are required."));
  if (!Array.isArray(protocol.permittedRoutes) || !Array.isArray(protocol.supportedFormulations) || !Array.isArray(protocol.sourceReferences) ||
      !formulation.formulationId?.trim() || !formulation.administrationRoute?.trim())
    return [...reasons, issue("INVALID_PROTOCOL", "Missing route, formulation or source metadata.")];
  if (protocol.sourceReferences.some(source => !source || typeof source.id !== "string" || typeof source.sourceName !== "string") ||
      protocol.supportedFormulations.some(entry => !entry || !entry.formulationId || !entry.administrationRoute))
    return [...reasons, issue("INVALID_PROTOCOL", "Incomplete source or formulation record.")];
  if (!protocol.protocolId?.trim() || !protocol.protocolVersion?.trim() || protocol.medicationId !== medicationId) reasons.push(issue("INVALID_PROTOCOL", "Protocol identity or medication association is invalid."));
  if ("lifecycleStatus" in protocol && protocol.lifecycleStatus !== "ACTIVE")
    reasons.push(issue("UNVERIFIED_PROTOCOL", "Only active lifecycle-managed protocols can be evaluated."));
  if (protocol.verificationStatus !== "VERIFIED") reasons.push(issue("UNVERIFIED_PROTOCOL", "The dosage protocol is not clinically verified and cannot be used by the calculation engine."));
  if (protocol.sourceReferences.some(source => typeof source?.id !== "string" || typeof source?.sourceName !== "string" || typeof source?.publicationOrVersion !== "string"))
    return [...reasons, issue("INVALID_PROTOCOL", "Source version and identification are required.")];
  if (protocol.verificationStatus === "VERIFIED" && (!protocol.sourceReferences.length || protocol.sourceReferences.some(source => !source?.id?.trim() || !source.sourceName?.trim() || !source.publicationOrVersion?.trim() || !(source.referenceIdentifier || source.sourceUrl)) || !Number.isFinite(Date.parse(protocol.lastReviewedAt ?? "")))) reasons.push(issue("INVALID_PROTOCOL", "A verified protocol must include source references and a review date."));
  if (protocol.prescribedDoseUnit !== "mg") reasons.push(issue("UNSUPPORTED_UNIT", "Only mg-based protocol values are supported by this engine."));
  if (!Number.isFinite(protocol.prescribedDoseValue) || protocol.prescribedDoseValue <= 0) reasons.push(issue("INVALID_DOSE_VALUE", "Protocol dose value must be a positive finite number."));
  if (protocol.maximumSingleDose && protocol.maximumSingleDose.unit !== "mg") reasons.push(issue("UNSUPPORTED_UNIT", "Maximum single dose must be expressed in mg."));
  if (protocol.maximumDailyDose && protocol.maximumDailyDose.unit !== "mg") reasons.push(issue("UNSUPPORTED_UNIT", "Maximum daily dose must be expressed in mg."));
  if (protocol.permittedRoutes.length === 0 || !protocol.permittedRoutes.includes(formulation.administrationRoute)) reasons.push(issue("UNSUPPORTED_ROUTE", "The requested administration route is not permitted by the protocol."));
  const supportedFormulation = protocol.supportedFormulations.find((entry) => entry.formulationId === formulation.formulationId && entry.dosageForm === formulation.dosageForm && entry.administrationRoute === formulation.administrationRoute);
  if (!["LIQUID", "TABLET", "OTHER"].includes(formulation.dosageForm) ||
      (formulation.dosageForm !== "LIQUID" && formulation.concentrationMgPerMl !== undefined) ||
      (formulation.dosageForm !== "TABLET" && formulation.tabletStrengthMg !== undefined) ||
      protocol.supportedFormulations.filter(entry => entry.formulationId === formulation.formulationId && entry.administrationRoute === formulation.administrationRoute).length > 1)
    reasons.push(issue("UNSUPPORTED_FORMULATION", "Ambiguous formulation, route or incompatible strength fields."));
  if (!supportedFormulation) reasons.push(issue("UNSUPPORTED_FORMULATION", "The requested formulation is not supported by the protocol."));
  else if (supportedFormulation.tabletSplitting !== formulation.tabletSplitting ||
      JSON.stringify(supportedFormulation.permittedTabletFractions) !== JSON.stringify(formulation.permittedTabletFractions) ||
      !["NOT_PERMITTED", "PERMITTED"].includes(formulation.tabletSplitting) ||
      (formulation.concentrationMgPerMl !== undefined && supportedFormulation.concentrationMgPerMl === undefined) ||
      (formulation.tabletStrengthMg !== undefined && supportedFormulation.tabletStrengthMg === undefined))
    reasons.push(issue("UNSUPPORTED_FORMULATION", "Strength and splitting permissions must be explicitly authorised by the protocol."));
  else if (supportedFormulation.concentrationMgPerMl !== undefined && formulation.concentrationMgPerMl !== undefined && supportedFormulation.concentrationMgPerMl !== formulation.concentrationMgPerMl) reasons.push(issue("UNSUPPORTED_FORMULATION", "The requested concentration does not match the protocol’s supported formulation."));
  else if (supportedFormulation.tabletStrengthMg !== undefined && formulation.tabletStrengthMg !== undefined && supportedFormulation.tabletStrengthMg !== formulation.tabletStrengthMg) reasons.push(issue("UNSUPPORTED_FORMULATION", "The requested tablet strength does not match the protocol’s supported formulation."));
  if (supportedFormulation && formulation.dosageForm === "LIQUID" && formulation.concentrationMgPerMl === undefined)
    reasons.push(issue("MISSING_CONCENTRATION", "An explicit concentration is required for a liquid."));
  if (supportedFormulation && formulation.dosageForm === "TABLET" && formulation.tabletStrengthMg === undefined)
    reasons.push(issue("MISSING_TABLET_STRENGTH", "An explicit tablet strength is required."));
  if (formulation.concentrationMgPerMl !== undefined && (!Number.isFinite(formulation.concentrationMgPerMl) || formulation.concentrationMgPerMl <= 0))
    reasons.push(issue("INVALID_CONCENTRATION", "Invalid concentration."));
  if (formulation.tabletStrengthMg !== undefined && (!Number.isFinite(formulation.tabletStrengthMg) || formulation.tabletStrengthMg <= 0))
    reasons.push(issue("INVALID_TABLET_STRENGTH", "Invalid tablet strength."));
  if (!protocol.roundingPolicy) reasons.push(issue("ROUNDING_POLICY_MISSING", "The protocol has no configured rounding policy."));
  return reasons;
}

export function validatePatientBoundaries(request: CalculationRequest, protocol: DosageProtocol): BlockingReason[] {
  const reasons: BlockingReason[] = [];
  if (!request.patientAge || !request.patientWeightKg) return [issue("PATIENT_EVIDENCE_REQUIRED", "Age and measured weight are required.")];
  const ageMonths = request.patientAge.years * 12 + request.patientAge.months;
  if (ageMonths < protocol.permittedAgeRange.minimumMonths || ageMonths > protocol.permittedAgeRange.maximumMonths) reasons.push(issue("AGE_OUT_OF_RANGE", "Patient age falls outside the protocol’s permitted age range."));
  if (request.patientWeightKg < protocol.permittedWeightRange.minimumKg || request.patientWeightKg > protocol.permittedWeightRange.maximumKg) reasons.push(issue("WEIGHT_OUT_OF_RANGE", "Patient weight falls outside the protocol’s permitted weight range."));
  if (!eligibleMeasurement(request.measurement, request.patientWeightKg, request.patientAge))
    reasons.push(issue("PATIENT_EVIDENCE_REQUIRED", "Recheck weight measurement, DOB and encounter times. Manual review required."));
  return reasons;
}

export function validateMedicationVerification(medicationStatus: CalculationRequest["medication"]["verificationStatus"]): BlockingReason[] {
  return medicationStatus === "VERIFIED" ? [] : [issue("UNVERIFIED_MEDICATION", "The medication record is not clinically verified and cannot enter a calculation workflow.")];
}
