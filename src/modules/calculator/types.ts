import type { MedicationRecord, SourceReference, VerificationStatus } from "@/modules/medication/types";
import type { PatientAge } from "@/modules/patient/types";

export type DoseBasis = "MG_PER_KG_PER_DOSE" | "MG_PER_KG_PER_DAY" | "FIXED_DOSE";
export type DoseUnit = "mg";
export type CalculationStatus = "SUCCESS" | "BLOCKED" | "INVALID_INPUT" | "PROTOCOL_UNAVAILABLE";
export type RoundingMode = "NONE" | "DECIMAL_PLACES" | "STEP";
export type FormulationType = "LIQUID" | "TABLET" | "OTHER";
export type ConversionType = "LIQUID_VOLUME" | "TABLET_QUANTITY";

export type RoundingPolicy = {
  mode: RoundingMode;
  precision?: number;
  step?: number;
  description: string;
};

export type DoseLimit = {
  value: number;
  unit: DoseUnit;
};

export type AgeRange = {
  minimumMonths: number;
  maximumMonths: number;
};

export type WeightRange = {
  minimumKg: number;
  maximumKg: number;
};

export type SupportedFormulation = {
  formulationId: string;
  dosageForm: FormulationType;
  administrationRoute: string;
  concentrationMgPerMl?: number;
  tabletStrengthMg?: number;
  tabletSplitting: "NOT_PERMITTED" | "PERMITTED";
  /** Explicit reviewed fractions, e.g. a permitted fraction of one tablet. */
  permittedTabletFractions?: readonly number[];
};

export type DoseFrequency = {
  dosesPerDay: number;
  label: string;
};

export type DosageProtocol = {
  protocolId: string;
  protocolVersion: string;
  medicationId: string;
  indicationId: string;
  doseBasis: DoseBasis;
  prescribedDoseValue: number;
  prescribedDoseUnit: DoseUnit;
  frequency: DoseFrequency;
  maximumSingleDose: DoseLimit | null;
  maximumDailyDose: DoseLimit | null;
  permittedAgeRange: AgeRange;
  permittedWeightRange: WeightRange;
  permittedRoutes: string[];
  supportedFormulations: SupportedFormulation[];
  roundingPolicy: RoundingPolicy | null;
  sourceReferences: SourceReference[];
  verificationStatus: VerificationStatus;
  lastReviewedAt: string | null;
};

export type CalculationFormulation = {
  formulationId: string;
  administrationRoute: string;
  dosageForm: FormulationType;
  concentrationMgPerMl?: number;
  tabletStrengthMg?: number;
  tabletSplitting: "NOT_PERMITTED" | "PERMITTED";
  /** Explicit reviewed fractions, e.g. a permitted fraction of one tablet. */
  permittedTabletFractions?: readonly number[];
};

export type CalculationConversion = {
  type: ConversionType;
};

export type CalculationRequest = {
  measurement?: import("../patient/types").Measurement;
  patientReference?: string;
  patientWeightKg: number | null | undefined;
  patientAge: PatientAge | null | undefined;
  medication: MedicationRecord;
  protocol: DosageProtocol | null | undefined;
  formulation: CalculationFormulation;
  conversion?: CalculationConversion;
  calculationId?: string;
  calculationTimestamp?: string;
};

export type CalculationErrorCode =
  | "MISSING_WEIGHT"
  | "INVALID_WEIGHT"
  | "MISSING_AGE"
  | "INVALID_AGE"
  | "PATIENT_EVIDENCE_REQUIRED"
  | "INVALID_PROTOCOL"
  | "PROTOCOL_UNAVAILABLE"
  | "UNVERIFIED_PROTOCOL"
  | "UNVERIFIED_MEDICATION"
  | "INVALID_DOSE_VALUE"
  | "UNSUPPORTED_UNIT"
  | "INVALID_FREQUENCY"
  | "AGE_OUT_OF_RANGE"
  | "WEIGHT_OUT_OF_RANGE"
  | "UNSUPPORTED_ROUTE"
  | "UNSUPPORTED_FORMULATION"
  | "MISSING_CONCENTRATION"
  | "INVALID_CONCENTRATION"
  | "MISSING_TABLET_STRENGTH"
  | "INVALID_TABLET_STRENGTH"
  | "MAX_SINGLE_DOSE_EXCEEDED"
  | "MAX_DAILY_DOSE_EXCEEDED"
  | "ROUNDING_POLICY_MISSING"
  | "ROUNDING_EXCEEDS_MAXIMUM";

export type BlockingReason = {
  code: CalculationErrorCode;
  message: string;
};

export type RoundingInformation = {
  policy: RoundingPolicy;
  unroundedDoseMg: number;
  roundedDoseMg: number;
};

export type CalculationResult = {
  /** Detached input snapshot; missing on legacy results, which cannot be released. */
  inputs?: CalculationRequest;
  calculationId: string;
  patientReference?: string;
  medicationReference: string;
  protocolReference?: string;
  protocolVersion?: string;
  inputWeightKg?: number;
  doseBasis?: DoseBasis;
  calculatedDoseMg?: number;
  unroundedDoseMg?: number;
  dailyDoseMg?: number;
  unroundedDailyDoseMg?: number;
  individualDoseMg?: number;
  liquidVolumeMl?: number;
  tabletQuantity?: number;
  validationStatus: CalculationStatus;
  blockingReasons: BlockingReason[];
  warnings: string[];
  roundingInformation?: RoundingInformation;
  calculationTimestamp: string;
};

export type MedicationCalculationContext = {
  medication: MedicationRecord;
  protocol: DosageProtocol;
};
