import type { MedicationRecord, SourceReference } from "../../src/modules/medication/types";
import type { DosageProtocol } from "../../src/modules/calculator/types";

const syntheticSource: SourceReference = {
  id: "synthetic-test-source",
  sourceName: "Synthetic test fixture — not clinical guidance",
  referenceIdentifier: "M4-SYNTHETIC-ONLY",
  publicationOrVersion: "Software test fixture",
  reviewedAt: "2026-01-01",
};

export const syntheticVerifiedMedication: MedicationRecord = {
  id: "synthetic-test-medication",
  genericName: "SYNTHETIC TEST MEDICATION — NOT FOR CLINICAL USE",
  brandNames: [],
  category: "Other Common Medicines",
  therapeuticClass: null,
  description: "Synthetic test fixture only.",
  formulations: [],
  administrationRoutes: ["ORAL"],
  contraindicationReference: null,
  sourceReferenceIds: [syntheticSource.id],
  verificationStatus: "VERIFIED",
  lastReviewedAt: syntheticSource.reviewedAt ?? null,
};

export const syntheticUnverifiedMedication: MedicationRecord = {
  ...syntheticVerifiedMedication,
  id: "synthetic-unverified-medication",
  verificationStatus: "UNVERIFIED",
};

export const syntheticPerDoseProtocol: DosageProtocol = {
  protocolId: "synthetic-per-dose-v1",
  protocolVersion: "synthetic-1.0",
  medicationId: syntheticVerifiedMedication.id,
  indicationId: "synthetic-indication",
  doseBasis: "MG_PER_KG_PER_DOSE",
  prescribedDoseValue: 2,
  prescribedDoseUnit: "mg",
  frequency: { dosesPerDay: 2, label: "Synthetic twice daily" },
  maximumSingleDose: { value: 100, unit: "mg" },
  maximumDailyDose: { value: 180, unit: "mg" },
  permittedAgeRange: { minimumMonths: 0, maximumMonths: 216 },
  permittedWeightRange: { minimumKg: 1, maximumKg: 100 },
  permittedRoutes: ["ORAL"],
  supportedFormulations: [
    { formulationId: "synthetic-liquid", dosageForm: "LIQUID", administrationRoute: "ORAL", concentrationMgPerMl: 10, tabletSplitting: "NOT_PERMITTED" },
    { formulationId: "synthetic-tablet", dosageForm: "TABLET", administrationRoute: "ORAL", tabletStrengthMg: 20, tabletSplitting: "NOT_PERMITTED" },
  ],
  roundingPolicy: { mode: "DECIMAL_PLACES", precision: 2, description: "Synthetic test output rounded to two decimal places." },
  sourceReferences: [syntheticSource],
  verificationStatus: "VERIFIED",
  lastReviewedAt: syntheticSource.reviewedAt ?? null,
};

export const syntheticDailyProtocol: DosageProtocol = {
  ...syntheticPerDoseProtocol,
  protocolId: "synthetic-per-day-v1",
  doseBasis: "MG_PER_KG_PER_DAY",
  prescribedDoseValue: 20,
  maximumDailyDose: { value: 500, unit: "mg" },
};

export const syntheticFixedProtocol: DosageProtocol = {
  ...syntheticPerDoseProtocol,
  protocolId: "synthetic-fixed-v1",
  doseBasis: "FIXED_DOSE",
  prescribedDoseValue: 40,
};

export const measured = { dateOfBirth: "2022-01-01", encounterAt: "2026-01-01T05:30", measuredAt: "2026-01-01T05:25", weightSource: "MEASURED" as const };

export const syntheticRequest = {
  measurement: measured,
  patientReference: "synthetic-patient",
  patientWeightKg: 10,
  patientAge: { years: 4, months: 0, days: 0 },
  medication: syntheticVerifiedMedication,
  protocol: syntheticPerDoseProtocol,
  formulation: { formulationId: "synthetic-liquid", dosageForm: "LIQUID" as const, administrationRoute: "ORAL", concentrationMgPerMl: 10, tabletSplitting: "NOT_PERMITTED" as const },
  calculationId: "synthetic-calculation",
  calculationTimestamp: "2026-01-01T00:00:00.000Z",
};
