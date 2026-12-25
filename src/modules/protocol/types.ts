import type { DosageProtocol, DoseBasis, DoseFrequency, DoseLimit, RoundingPolicy, SupportedFormulation } from "@/modules/calculator/types";
import type { MedicationRecord, SourceReference } from "@/modules/medication/types";

export type ProtocolLifecycleStatus = "DRAFT" | "SOURCE_PENDING" | "UNDER_CLINICAL_REVIEW" | "REVISION_REQUIRED" | "APPROVED" | "ACTIVE" | "REJECTED" | "ARCHIVED";
export type ProtocolStructuralStatus = "STRUCTURALLY_VALID" | "STRUCTURALLY_INVALID" | "CLINICALLY_UNREVIEWED" | "CLINICALLY_APPROVED";
export type ClinicalSourceType = "QUICK_REFERENCE" | "GOVERNMENT_GUIDELINE" | "PAEDIATRIC_FORMULARY" | "PROFESSIONAL_ASSOCIATION" | "OFFICIAL_PRODUCT_INFORMATION" | "PEER_REVIEWED_PUBLICATION";
export type SourceQuality = "NOT_ASSESSED" | "ACCEPTABLE" | "INSUFFICIENT";
export type ReviewDecision = "APPROVE" | "REJECT" | "REQUEST_REVISION";

export type ClinicalSource = {
  sourceId: string;
  sourceName: string;
  issuingOrganisation: string;
  sourceType: ClinicalSourceType;
  publicationTitle: string;
  publicationVersion?: string;
  publicationDate?: string;
  officialUrl?: string;
  relevantSection?: string;
  pageNumber?: string;
  accessDate: string;
  notes?: string;
  quality: SourceQuality;
};

export type ProtocolReview = {
  reviewId: string;
  reviewerIdentifier: string;
  reviewerRole: string;
  professionalQualification?: string;
  reviewTimestamp: string;
  protocolVersion: string;
  sourceMaterialReviewed: string[];
  decision: ReviewDecision;
  comments: string;
  revisionRequests: string[];
  approvalEvidence?: string;
};

export type ProtocolDraft = {
  extraction?: { extractId: string; documentSha256: string; status: "SOURCE_EXTRACTED" };
  protocolId: string;
  medicationId: string;
  protocolName: string;
  indication: string;
  indicationDescription: string;
  version: string;
  minimumAgeMonths: number | null;
  maximumAgeMonths: number | null;
  minimumWeightKg: number | null;
  maximumWeightKg: number | null;
  doseBasis: DoseBasis | null;
  doseValue: number | null;
  doseUnit: "mg" | null;
  frequency: DoseFrequency | null;
  roundingPolicy: RoundingPolicy | null;
  maximumSingleDose: DoseLimit | null;
  maximumDailyDose: DoseLimit | null;
  permittedRoutes: string[];
  permittedFormulations: SupportedFormulation[];
  formulationId: string | null;
  concentration: number | null;
  concentrationUnit: string | null;
  administrationInstructions: string;
  duration: string;
  contraindicationReferences: string[];
  interactionReferences: string[];
  requiredClinicalChecks: string[];
  sourceIds: string[];
  sourceVersion: string;
  sourcePublicationDate: string;
  sourceAccessDate: string;
  reviewDate: string;
  createdBy: string;
  submittedBy: string;
  reviewedBy: string;
  reviewerRole: string;
  reviewerQualification: string;
  approvedBy: string;
  approvalTimestamp: string;
  reviewComments: string;
  approvalEvidence: string;
  lifecycleStatus: ProtocolLifecycleStatus;
  previousVersionId: string | null;
  reviews: ProtocolReview[];
};

export type ProtocolValidationIssue = { code: string; message: string };
export type ProtocolValidationResult = { status: ProtocolStructuralStatus; issues: ProtocolValidationIssue[] };

export type ProtocolWorkflowResult = { protocol: ProtocolDraft | null; issues: ProtocolValidationIssue[]; message: string };

export type ActiveProtocolGateInput = {
  draft: ProtocolDraft;
  medication: MedicationRecord | null | undefined;
  sources: readonly ClinicalSource[];
  /** @deprecated Caller flags never grant approval or activation. */
  activationAuthorized?: boolean;
};

export type CalculationReadyProtocol = DosageProtocol & { lifecycleStatus: "ACTIVE"; sourceIds: string[] };
export type ProtocolSourceReference = SourceReference;
