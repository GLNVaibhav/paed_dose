import type { MedicationRecord } from "@/modules/medication/types";
import type { ActiveProtocolGateInput, CalculationReadyProtocol, ClinicalSource, ProtocolDraft, ProtocolReview, ProtocolWorkflowResult } from "@/modules/protocol/types";
import { canSubmitProtocol, validateProtocolStructure } from "@/modules/protocol/validation";

const issueResult = (protocol: ProtocolDraft, issues: ProtocolWorkflowResult["issues"], message: string): ProtocolWorkflowResult => ({ protocol, issues, message });

export function submitProtocol(draft: ProtocolDraft, sources: readonly ClinicalSource[], submittedBy: string): ProtocolWorkflowResult {
  const validation = canSubmitProtocol(draft, sources);
  if (validation.status === "STRUCTURALLY_INVALID") return issueResult(draft, validation.issues, "Protocol cannot be submitted until structural and source issues are resolved.");
  if (!submittedBy.trim()) return issueResult(draft, [{ code: "MISSING_SUBMITTER", message: "A submitter identifier is required." }], "Protocol cannot be submitted without a submitter identifier.");
  return { protocol: { ...draft, lifecycleStatus: "UNDER_CLINICAL_REVIEW", submittedBy }, issues: [], message: "Protocol submitted for clinical review. This does not approve or activate it." };
}

export function recordReview(draft: ProtocolDraft, review: ProtocolReview, sources: readonly ClinicalSource[] = []): ProtocolWorkflowResult {
  if (draft.lifecycleStatus !== "UNDER_CLINICAL_REVIEW" && draft.lifecycleStatus !== "REVISION_REQUIRED") return issueResult(draft, [{ code: "INVALID_REVIEW_STATE", message: "Only submitted or revision-requested protocols can receive a review decision." }], "Review cannot be recorded in the current lifecycle state.");
  if (!review.reviewerIdentifier.trim() || !review.reviewerRole.trim() || !review.comments.trim()) return issueResult(draft, [{ code: "INCOMPLETE_REVIEW", message: "Reviewer identifier, role, and comments are required." }], "Review requires an identified reviewer, role, and comments.");
  if (review.decision === "APPROVE" && (!review.professionalQualification?.trim() || !review.approvalEvidence?.trim() || review.sourceMaterialReviewed.length === 0)) return issueResult(draft, [{ code: "INCOMPLETE_QUALIFIED_APPROVAL", message: "Approval requires professional qualification, approval evidence, and a source-material record." }], "Approval requires documented qualified review evidence.");
  const reviews = [...draft.reviews, review];
  if (review.decision === "REQUEST_REVISION") return { protocol: { ...draft, reviews, lifecycleStatus: "REVISION_REQUIRED", reviewComments: review.comments }, issues: [], message: "Revision requested. The protocol remains non-actionable." };
  if (review.decision === "REJECT") return { protocol: { ...draft, reviews, lifecycleStatus: "REJECTED", reviewedBy: review.reviewerIdentifier, reviewDate: review.reviewTimestamp, reviewComments: review.comments }, issues: [], message: "Protocol rejected. Rejected protocols cannot become active." };
  const reviewed = { ...draft, reviews, lifecycleStatus: "APPROVED" as const, reviewedBy: review.reviewerIdentifier, approvedBy: review.reviewerIdentifier, approvalTimestamp: review.reviewTimestamp, reviewDate: review.reviewTimestamp, reviewComments: review.comments, approvalEvidence: review.approvalEvidence ?? "" };
  const validation = validateProtocolStructure(reviewed, sources);
  if (validation.issues.length) return issueResult({ ...reviewed, lifecycleStatus: "REVISION_REQUIRED" }, validation.issues, "Approval was not granted. The review identified missing structural or source evidence.");
  return { protocol: reviewed, issues: [], message: "Protocol approved for governance purposes. Activation still requires the activation gate." };
}

export function activateProtocol(input: ActiveProtocolGateInput): ProtocolWorkflowResult {
  const { draft, medication, sources } = input;
  const validation = validateProtocolStructure(draft, sources);
  const issues = [...validation.issues];
  if (draft.lifecycleStatus !== "APPROVED") issues.push({ code: "NOT_APPROVED", message: "Only an approved protocol may be considered for activation." });
  if (!medication) issues.push({ code: "MISSING_MEDICATION", message: "A medication record is required for activation." });
  else if (medication.verificationStatus !== "VERIFIED") issues.push({ code: "UNVERIFIED_MEDICATION", message: "The linked medication is not clinically verified." });
  if (!input.activationAuthorized) issues.push({ code: "ACTIVATION_AUTHORIZATION_REQUIRED", message: "Secure qualified clinical authorization is not available in this local development interface." });
  if (issues.length) return issueResult(draft, issues, "Protocol activation is blocked. No calculation-ready protocol was created.");
  return { protocol: { ...draft, lifecycleStatus: "ACTIVE" }, issues: [], message: "Protocol activated." };
}

export function archiveProtocol(draft: ProtocolDraft): ProtocolWorkflowResult {
  if (draft.lifecycleStatus !== "ACTIVE" && draft.lifecycleStatus !== "APPROVED") return issueResult(draft, [{ code: "INVALID_ARCHIVE_STATE", message: "Only approved or active protocols can be archived." }], "Protocol cannot be archived from its current state.");
  return { protocol: { ...draft, lifecycleStatus: "ARCHIVED" }, issues: [], message: "Protocol archived and unavailable for calculations." };
}

export function createNewProtocolVersion(active: ProtocolDraft, newVersion: string): ProtocolDraft {
  return { ...active, protocolId: `${active.protocolId}-v${newVersion}`, version: newVersion, lifecycleStatus: "DRAFT", previousVersionId: active.protocolId, reviews: [], submittedBy: "", reviewedBy: "", approvedBy: "", approvalTimestamp: "", reviewComments: "", approvalEvidence: "" };
}

export function toCalculationReadyProtocol(draft: ProtocolDraft, sources: readonly ClinicalSource[], medication: MedicationRecord | null | undefined, activationAuthorized = false): CalculationReadyProtocol | null {
  const result = activateProtocol({ draft, sources, medication, activationAuthorized });
  if (!result.protocol || result.issues.length || !draft.doseBasis || draft.doseValue === null || !draft.doseUnit || !draft.frequency || !draft.roundingPolicy || draft.minimumAgeMonths === null || draft.maximumAgeMonths === null || draft.minimumWeightKg === null || draft.maximumWeightKg === null) return null;
  const sourceReferences = sources.filter((source) => draft.sourceIds.includes(source.sourceId)).map((source) => ({ id: source.sourceId, sourceName: source.sourceName, sourceUrl: source.officialUrl, publicationOrVersion: source.publicationVersion, reviewedAt: source.accessDate }));
  return { protocolId: draft.protocolId, protocolVersion: draft.version, medicationId: draft.medicationId, indicationId: draft.indication, doseBasis: draft.doseBasis, prescribedDoseValue: draft.doseValue, prescribedDoseUnit: draft.doseUnit, frequency: draft.frequency, maximumSingleDose: draft.maximumSingleDose, maximumDailyDose: draft.maximumDailyDose, permittedAgeRange: { minimumMonths: draft.minimumAgeMonths, maximumMonths: draft.maximumAgeMonths }, permittedWeightRange: { minimumKg: draft.minimumWeightKg, maximumKg: draft.maximumWeightKg }, permittedRoutes: draft.permittedRoutes, supportedFormulations: draft.permittedFormulations, roundingPolicy: draft.roundingPolicy, sourceReferences, verificationStatus: "VERIFIED", lastReviewedAt: draft.reviewDate, lifecycleStatus: "ACTIVE", sourceIds: draft.sourceIds };
}
