import { qualifiedReview, approvedVersion } from "./authority";
import type { MedicationRecord } from "@/modules/medication/types";
import type {
  ActiveProtocolGateInput,
  CalculationReadyProtocol,
  ClinicalSource,
  ProtocolDraft,
  ProtocolReview,
  ProtocolWorkflowResult,
} from "@/modules/protocol/types";
import { canSubmitProtocol, validateProtocolStructure } from "@/modules/protocol/validation";

const issueResult = (
  protocol: ProtocolDraft,
  issues: ProtocolWorkflowResult["issues"],
  message: string,
): ProtocolWorkflowResult => ({ protocol, issues, message });

export function submitProtocol(
  draft: ProtocolDraft,
  sources: readonly ClinicalSource[],
  submittedBy: string,
): ProtocolWorkflowResult {
  if (!["DRAFT", "SOURCE_PENDING", "REVISION_REQUIRED"].includes(draft.lifecycleStatus))
    return issueResult(
      draft,
      [
        {
          code: "INVALID_SUBMISSION_STATE",
          message: "Only draft, source-pending or revised records may be submitted.",
        },
      ],
      "Submission blocked.",
    );
  const validation = canSubmitProtocol(draft, sources);
  if (validation.status === "STRUCTURALLY_INVALID")
    return issueResult(
      draft,
      validation.issues,
      "Protocol cannot be submitted until structural and source issues are resolved.",
    );
  if (!submittedBy.trim())
    return issueResult(
      draft,
      [{ code: "MISSING_SUBMITTER", message: "A submitter identifier is required." }],
      "Protocol cannot be submitted without a submitter identifier.",
    );
  return {
    protocol: { ...draft, lifecycleStatus: "UNDER_CLINICAL_REVIEW", submittedBy },
    issues: [],
    message: "Protocol submitted for clinical review. This does not approve or activate it.",
  };
}

export function recordReview(
  draft: ProtocolDraft,
  review: ProtocolReview,
  sources: readonly ClinicalSource[] = [],
): ProtocolWorkflowResult {
  if (draft.lifecycleStatus !== "UNDER_CLINICAL_REVIEW" && draft.lifecycleStatus !== "REVISION_REQUIRED")
    return issueResult(
      draft,
      [
        {
          code: "INVALID_REVIEW_STATE",
          message: "Only submitted or revision-requested protocols can receive a review decision.",
        },
      ],
      "Review cannot be recorded in the current lifecycle state.",
    );
  if (!review.reviewerIdentifier.trim() || !review.reviewerRole.trim() || !review.comments.trim())
    return issueResult(
      draft,
      [{ code: "INCOMPLETE_REVIEW", message: "Reviewer identifier, role, and comments are required." }],
      "Review requires an identified reviewer, role, and comments.",
    );
  if (
    review.decision === "APPROVE" &&
    (!review.professionalQualification?.trim() ||
      !review.approvalEvidence?.trim() ||
      review.sourceMaterialReviewed.length === 0)
  )
    return issueResult(
      draft,
      [
        {
          code: "INCOMPLETE_QUALIFIED_APPROVAL",
          message:
            "Approval requires professional qualification, approval evidence, and a source-material record.",
        },
      ],
      "Approval requires documented qualified review evidence.",
    );
  if (
    !["APPROVE", "REQUEST_REVISION", "REJECT"].includes(review.decision) ||
    !review.reviewId.trim() ||
    draft.reviews.some((previous) => previous.reviewId === review.reviewId) ||
    review.protocolVersion !== draft.version ||
    !Number.isFinite(Date.parse(review.reviewTimestamp))
  ) {
    return issueResult(
      draft,
      [{ code: "REVIEW_SCOPE_INVALID", message: "A unique, dated decision on this version is required." }],
      "Review blocked.",
    );
  }
  const reviews = [...draft.reviews, structuredClone(review)];
  if (review.decision === "REQUEST_REVISION")
    return {
      protocol: { ...draft, reviews, lifecycleStatus: "REVISION_REQUIRED", reviewComments: review.comments },
      issues: [],
      message: "Revision requested. The protocol remains non-actionable.",
    };
  if (review.decision === "REJECT")
    return {
      protocol: {
        ...draft,
        reviews,
        lifecycleStatus: "REJECTED",
        reviewedBy: review.reviewerIdentifier,
        reviewDate: review.reviewTimestamp,
        reviewComments: review.comments,
      },
      issues: [],
      message: "Protocol rejected. Rejected protocols cannot become active.",
    };
  if (
    draft.lifecycleStatus !== "UNDER_CLINICAL_REVIEW" ||
    !draft.submittedBy ||
    [draft.createdBy, draft.submittedBy].includes(review.reviewerIdentifier) ||
    review.revisionRequests.length ||
    review.sourceMaterialReviewed.length !== draft.sourceIds.length ||
    !draft.sourceIds.every((id) => review.sourceMaterialReviewed.includes(id))
  ) {
    return issueResult(
      draft,
      [
        {
          code: "REVIEW_SCOPE_INVALID",
          message:
            "Independent qualified review must cover every source of this version, without open revisions.",
        },
      ],
      "Approval blocked.",
    );
  }
  if (!qualifiedReview(draft, review, sources)) {
    return issueResult(
      draft,
      [
        {
          code: "QUALIFIED_AUTHORITY_REQUIRED",
          message: "Reviewer credentials and evidence cannot be authenticated locally.",
        },
      ],
      "Approval blocked. No trusted clinical attestation.",
    );
  }
  const reviewed = {
    ...draft,
    reviews,
    lifecycleStatus: "APPROVED" as const,
    reviewerRole: review.reviewerRole,
    reviewerQualification: review.professionalQualification!,
    reviewedBy: review.reviewerIdentifier,
    approvedBy: review.reviewerIdentifier,
    approvalTimestamp: review.reviewTimestamp,
    reviewDate: review.reviewTimestamp,
    reviewComments: review.comments,
    approvalEvidence: review.approvalEvidence ?? "",
  };
  const validation = validateProtocolStructure(reviewed, sources);
  if (validation.issues.length)
    return issueResult(
      { ...reviewed, lifecycleStatus: "REVISION_REQUIRED" },
      validation.issues,
      "Approval was not granted. The review identified missing structural or source evidence.",
    );
  return {
    protocol: reviewed,
    issues: [],
    message: "Protocol approved for governance purposes. Activation still requires the activation gate.",
  };
}

export function activateProtocol(input: ActiveProtocolGateInput): ProtocolWorkflowResult {
  const { draft, medication, sources } = input;
  const validation = validateProtocolStructure(draft, sources);
  const issues = [...validation.issues];
  if (draft.lifecycleStatus !== "APPROVED")
    issues.push({
      code: "NOT_APPROVED",
      message: "Only an approved protocol may be considered for activation.",
    });
  if (!medication)
    issues.push({ code: "MISSING_MEDICATION", message: "A medication record is required for activation." });
  else if (medication.verificationStatus !== "VERIFIED")
    issues.push({
      code: "UNVERIFIED_MEDICATION",
      message: "The linked medication is not clinically verified.",
    });
  if (
    medication &&
    (draft.medicationId !== medication.id ||
      !medication.lastReviewedAt ||
      !medication.sourceReferenceIds.length)
  )
    issues.push({
      code: "MEDICATION_EVIDENCE_MISMATCH",
      message: "Verified medication identity, review date and sources are required.",
    });
  if (
    validation.status !== "CLINICALLY_APPROVED" ||
    !medication ||
    !approvedVersion(draft, sources, medication)?.released
  )
    issues.push({
      code: "ACTIVATION_AUTHORIZATION_REQUIRED",
      message: "Secure qualified clinical authorization is not available in this local development interface.",
    });
  if (issues.length)
    return issueResult(
      draft,
      issues,
      "Protocol activation is blocked. No calculation-ready protocol was created.",
    );
  return { protocol: { ...draft, lifecycleStatus: "ACTIVE" }, issues: [], message: "Protocol activated." };
}

export function archiveProtocol(draft: ProtocolDraft): ProtocolWorkflowResult {
  if (draft.lifecycleStatus !== "ACTIVE" && draft.lifecycleStatus !== "APPROVED")
    return issueResult(
      draft,
      [{ code: "INVALID_ARCHIVE_STATE", message: "Only approved or active protocols can be archived." }],
      "Protocol cannot be archived from its current state.",
    );
  return {
    protocol: { ...draft, lifecycleStatus: "ARCHIVED" },
    issues: [],
    message: "Protocol archived and unavailable for calculations.",
  };
}

export function createNewProtocolVersion(active: ProtocolDraft, newVersion: string): ProtocolDraft {
  return {
    ...active,
    protocolId: `${active.protocolId}-v${newVersion}`,
    version: newVersion,
    lifecycleStatus: "DRAFT",
    previousVersionId: active.protocolId,
    reviews: [],
    submittedBy: "",
    reviewedBy: "",
    approvedBy: "",
    approvalTimestamp: "",
    reviewComments: "",
    reviewerRole: "",
    reviewerQualification: "",
    reviewDate: "",
    approvalEvidence: "",
  };
}

export function toCalculationReadyProtocol(
  draft: ProtocolDraft,
  sources: readonly ClinicalSource[],
  medication: MedicationRecord | null | undefined,
  activationAuthorized = false,
): CalculationReadyProtocol | null {
  const result = activateProtocol({ draft, sources, medication, activationAuthorized });
  if (
    !result.protocol ||
    result.issues.length ||
    !draft.doseBasis ||
    draft.doseValue === null ||
    !draft.doseUnit ||
    !draft.frequency ||
    !draft.roundingPolicy ||
    draft.minimumAgeMonths === null ||
    draft.maximumAgeMonths === null ||
    draft.minimumWeightKg === null ||
    draft.maximumWeightKg === null
  )
    return null;
  // Return only the independently released snapshot, never a caller-converted draft.
  const ready = approvedVersion(draft, sources, medication)?.released;
  return ready &&
    ready.lifecycleStatus === "ACTIVE" &&
    ready.verificationStatus === "VERIFIED" &&
    ready.medicationId === medication?.id &&
    ready.protocolId === draft.protocolId &&
    ready.protocolVersion === draft.version
    ? structuredClone(ready)
    : null;
}
