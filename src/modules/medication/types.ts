export const MEDICATION_CATEGORIES = [
  "Fever & Pain",
  "Allergy & Itch",
  "Diarrhoea & Vomiting",
  "Antibiotics",
  "Respiratory",
  "Other Common Medicines",
] as const;

export type MedicationCategory = (typeof MEDICATION_CATEGORIES)[number];
export type VerificationStatus = "UNVERIFIED" | "UNDER_REVIEW" | "VERIFIED" | "ARCHIVED";

export type SourceReference = {
  id: string;
  sourceName: string;
  sourceUrl?: string;
  referenceIdentifier?: string;
  publicationOrVersion?: string;
  reviewedAt?: string;
};

export type Formulation = {
  id: string;
  dosageForm: string;
  strength?: string;
  concentration?: string;
  concentrationUnit?: string;
  packagingInformation?: string;
  administrationRoute: string;
};

export type MedicationRecord = {
  id: string;
  genericName: string;
  brandNames: string[];
  category: MedicationCategory;
  therapeuticClass: string | null;
  description: string;
  formulations: Formulation[];
  administrationRoutes: string[];
  contraindicationReference: string | null;
  sourceReferenceIds: string[];
  verificationStatus: VerificationStatus;
  lastReviewedAt: string | null;
};

export type Medication = Omit<MedicationRecord, "sourceReferenceIds"> & {
  sourceReferences: SourceReference[];
};
