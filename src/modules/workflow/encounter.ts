import { clinicalSources } from "@/data/protocol-sources";
import { medications } from "@/data/medications";
import { safetyRules } from "@/data/safety-rules";
import type { Patient } from "../patient/types";
import { eligibleMeasurement } from "../patient/validation";
import { calculateDose } from "../calculator/engine";
import { evaluateClinicalSafety } from "../safety/engine";
import type { AllergyInformation } from "../safety/types";
import { releasedProtocols } from "../protocol/authority";
import type { ResultInput } from "../results/types";

// A protocol release alone does not attest that interaction, contraindication,
// allergy and patient-specific rule coverage is complete for this indication.
type Coverage = {
  protocolId: string;
  version: string;
  ruleVersions: readonly { id: string; version: string }[];
};
const reviewedCoverage: readonly Coverage[] = Object.freeze([]);

export function availableChoices(patient: Patient) {
  if (!patient || !eligibleMeasurement(patient, patient.weightKg, patient.age)) return [];
  return releasedProtocols().flatMap((protocol) => {
    if (
      !protocol ||
      !protocol.permittedAgeRange ||
      !protocol.permittedWeightRange ||
      !protocol.indicationId ||
      !protocol.protocolId ||
      !protocol.protocolVersion ||
      !protocol.supportedFormulations?.length ||
      !protocol.maximumSingleDose ||
      !protocol.maximumDailyDose ||
      !protocol.roundingPolicy ||
      !protocol.sourceIds?.length ||
      new Set(protocol.sourceIds).size !== protocol.sourceIds.length
    )
      return [];
    const medication = medications.find((m) => m.id === protocol.medicationId);
    if (
      !medication ||
      medication.verificationStatus !== "VERIFIED" ||
      !medication.lastReviewedAt ||
      !medication.sourceReferenceIds.length ||
      protocol.lifecycleStatus !== "ACTIVE" ||
      protocol.verificationStatus !== "VERIFIED" ||
      !protocol.sourceIds.length ||
      !protocol.sourceIds.every((id) =>
        clinicalSources.some((source) => source.sourceId === id && source.quality === "ACCEPTABLE"),
      )
    )
      return [];
    const coverage = reviewedCoverage.find(
      (c) => c.protocolId === protocol.protocolId && c.version === protocol.protocolVersion,
    );
    if (
      !coverage?.ruleVersions.length ||
      !coverage.ruleVersions.every(({ id, version }) =>
        safetyRules.some(
          (r) =>
            r.ruleId === id &&
            r.version === version &&
            r.verificationStatus === "VERIFIED" &&
            r.sourceReferences.length,
        ),
      )
    )
      return [];
    const ageMonths = patient.age.years * 12 + patient.age.months;
    if (
      ageMonths < protocol.permittedAgeRange.minimumMonths ||
      ageMonths > protocol.permittedAgeRange.maximumMonths ||
      patient.weightKg < protocol.permittedWeightRange.minimumKg ||
      patient.weightKg > protocol.permittedWeightRange.maximumKg
    )
      return [];
    return protocol.supportedFormulations.flatMap((formulation) => {
      if (
        !medication.formulations.some(
          (f) =>
            f.id === formulation.formulationId && f.administrationRoute === formulation.administrationRoute,
        ) ||
        !protocol.permittedRoutes.includes(formulation.administrationRoute)
      )
        return [];
      const key = JSON.stringify([
        medication.id,
        protocol.indicationId,
        protocol.protocolId,
        protocol.protocolVersion,
        formulation.formulationId,
        formulation.administrationRoute,
      ]);
      return [{ key, medication, protocol, formulation }];
    });
  });
}

// Session-only integrity check. Never rehydrate prescribing permission from
// saved JSON, browser state, or a caller-supplied ACTIVE flag.
const checked = new WeakMap<ResultInput, string>();
export function checkedEncounter(input: ResultInput) {
  if (!checked.has(input) || checked.get(input) !== JSON.stringify(input) || !input.patient) return false;
  // The same in-memory result is not a perpetual permission. Re-resolve
  // selection, including release validity, without rerunning arithmetic.
  return availableChoices(input.patient).some(
    (choice) =>
      JSON.stringify(choice.protocol) === JSON.stringify(input.protocol) &&
      JSON.stringify(choice.formulation) === JSON.stringify(input.formulation) &&
      JSON.stringify(choice.medication) === JSON.stringify(input.medication),
  );
}

export function evaluateEncounter(
  patient: Patient,
  key: string,
  allergyInformation: AllergyInformation,
): ResultInput | null {
  // Re-resolve the entire selection from authorised data at evaluation time.
  const options = availableChoices(patient).filter((option) => option.key === key);
  if (options.length !== 1) return null;
  const { medication, protocol, formulation } = options[0];
  const calculationResult = calculateDose({
    patientReference: patient.reference,
    patientAge: patient.age,
    patientWeightKg: patient.weightKg,
    measurement: {
      dateOfBirth: patient.dateOfBirth,
      measuredAt: patient.measuredAt,
      encounterAt: patient.encounterAt,
      weightSource: patient.weightSource,
    },
    medication,
    protocol,
    formulation,
    conversion:
      formulation.dosageForm === "LIQUID"
        ? { type: "LIQUID_VOLUME" }
        : formulation.dosageForm === "TABLET"
          ? { type: "TABLET_QUANTITY" }
          : undefined,
  });
  const safetyEvaluation = evaluateClinicalSafety({
    medication,
    protocol,
    formulation,
    patient,
    calculationResult,
    allergyInformation,
    safetyRules,
    policy: { unknownAllergyStatus: "BLOCK", unverifiedAllergyEntry: "BLOCK" },
  });
  const result: ResultInput = {
    patient,
    medication,
    protocol,
    formulation,
    calculationResult,
    safetyEvaluation,
    protocolSources: clinicalSources,
  };
  if (
    allergyInformation?.status === "NO_KNOWN_ALLERGIES_RECORDED" &&
    allergyInformation.entries.length === 0 &&
    calculationResult.validationStatus === "SUCCESS" &&
    !calculationResult.blockingReasons.length &&
    safetyEvaluation.overallStatus === "APPROVED_FOR_NEXT_STAGE" &&
    !safetyEvaluation.blockingIssues.length &&
    !safetyEvaluation.warnings.length &&
    !safetyEvaluation.skippedUnverifiedRuleIds.length &&
    safetyEvaluation.evaluatedRuleIds.length > 0 &&
    safetyEvaluation.calculationId === calculationResult.calculationId
  )
    checked.set(result, JSON.stringify(result));
  return result;
}
