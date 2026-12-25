import { approvedVersion } from "./authority";
import type {
  ClinicalSource,
  ProtocolDraft,
  ProtocolValidationIssue,
  ProtocolValidationResult,
} from "@/modules/protocol/types";

const supportedUnits = new Set(["mg"]);

export function validateProtocolStructure(
  draft: ProtocolDraft,
  sources: readonly ClinicalSource[],
): ProtocolValidationResult {
  const issues: ProtocolValidationIssue[] = [];
  if (!draft.protocolId.trim())
    issues.push({ code: "MISSING_PROTOCOL_ID", message: "Protocol id is required." });
  if (!draft.medicationId.trim())
    issues.push({ code: "MISSING_MEDICATION_ID", message: "Medication id is required." });
  if (!draft.protocolName.trim())
    issues.push({ code: "MISSING_PROTOCOL_NAME", message: "Protocol name is required." });
  if (!draft.indication.trim())
    issues.push({ code: "MISSING_INDICATION", message: "Clinical indication is required." });
  if (!draft.version.trim()) issues.push({ code: "MISSING_VERSION", message: "Protocol version is required." });
  if (!draft.doseBasis) issues.push({ code: "MISSING_DOSE_BASIS", message: "Dose basis is required." });
  if (draft.doseValue === null)
    issues.push({ code: "MISSING_DOSE_VALUE", message: "Dose value is required for a calculation protocol." });
  if (!draft.doseUnit) issues.push({ code: "MISSING_DOSE_UNIT", message: "Dose unit is required." });
  if (!draft.frequency) issues.push({ code: "MISSING_FREQUENCY", message: "Dose frequency is required." });
  if (!draft.roundingPolicy)
    issues.push({
      code: "MISSING_ROUNDING_POLICY",
      message: "A designated rounding policy is required by the M4 protocol model.",
    });
  if (draft.minimumAgeMonths === null || draft.maximumAgeMonths === null)
    issues.push({
      code: "MISSING_AGE_BOUNDARIES",
      message: "Minimum and maximum age boundaries are required.",
    });
  if (draft.minimumWeightKg === null || draft.maximumWeightKg === null)
    issues.push({
      code: "MISSING_WEIGHT_BOUNDARIES",
      message: "Minimum and maximum weight boundaries are required.",
    });
  if (draft.permittedRoutes.length === 0)
    issues.push({ code: "MISSING_ROUTE", message: "At least one permitted administration route is required." });
  if (draft.permittedFormulations.length === 0)
    issues.push({ code: "MISSING_FORMULATION", message: "At least one permitted formulation is required." });
  if (draft.doseUnit !== null && !supportedUnits.has(draft.doseUnit))
    issues.push({
      code: "UNSUPPORTED_DOSE_UNIT",
      message: "Dose unit is not supported by the M4 protocol model.",
    });
  if (draft.doseValue !== null && (!Number.isFinite(draft.doseValue) || draft.doseValue <= 0))
    issues.push({
      code: "INVALID_DOSE_VALUE",
      message: "Dose value must be a positive finite value when supplied.",
    });
  if (
    draft.frequency &&
    (!Number.isInteger(draft.frequency.dosesPerDay) ||
      draft.frequency.dosesPerDay <= 0 ||
      !draft.frequency.label.trim())
  )
    issues.push({
      code: "INVALID_FREQUENCY",
      message: "Frequency must have a positive whole-number frequency and a label.",
    });
  if (
    draft.minimumAgeMonths !== null &&
    draft.maximumAgeMonths !== null &&
    (draft.minimumAgeMonths < 0 || draft.maximumAgeMonths < draft.minimumAgeMonths)
  )
    issues.push({
      code: "INVALID_AGE_BOUNDARIES",
      message: "Age boundaries must be non-negative and ordered.",
    });
  if (
    draft.minimumWeightKg !== null &&
    draft.maximumWeightKg !== null &&
    (draft.minimumWeightKg <= 0 || draft.maximumWeightKg < draft.minimumWeightKg)
  )
    issues.push({
      code: "INVALID_WEIGHT_BOUNDARIES",
      message: "Weight boundaries must be positive and ordered.",
    });
  if (draft.maximumSingleDose && draft.maximumSingleDose.value <= 0)
    issues.push({
      code: "INVALID_MAX_SINGLE_DOSE",
      message: "Maximum single dose must be positive when supplied.",
    });
  if (draft.maximumDailyDose && draft.maximumDailyDose.value <= 0)
    issues.push({
      code: "INVALID_MAX_DAILY_DOSE",
      message: "Maximum daily dose must be positive when supplied.",
    });
  if (
    draft.maximumSingleDose &&
    draft.maximumDailyDose &&
    draft.maximumDailyDose.value < draft.maximumSingleDose.value
  )
    issues.push({
      code: "INCONSISTENT_DOSE_LIMITS",
      message: "Maximum daily dose cannot be lower than maximum single dose.",
    });
  if (
    draft.formulationId &&
    !draft.permittedFormulations.some((formulation) => formulation.formulationId === draft.formulationId)
  )
    issues.push({
      code: "FORMULATION_REFERENCE_MISSING",
      message: "The selected formulation must exist in permitted formulations.",
    });
  if (
    !Number.isInteger(draft.minimumAgeMonths) ||
    !Number.isInteger(draft.maximumAgeMonths) ||
    !Number.isFinite(draft.minimumWeightKg) ||
    !Number.isFinite(draft.maximumWeightKg)
  )
    issues.push({
      code: "INCOMPLETE_BOUNDARIES",
      message: "Whole month and finite weight boundaries are required.",
    });
  if (draft.doseBasis && !["MG_PER_KG_PER_DOSE", "MG_PER_KG_PER_DAY", "FIXED_DOSE"].includes(draft.doseBasis))
    issues.push({ code: "UNSUPPORTED_DOSE_BASIS", message: "Unsupported dose basis." });
  for (const limit of [draft.maximumSingleDose, draft.maximumDailyDose]) {
    if (limit !== null && (!limit || !Number.isFinite(limit.value) || limit.unit !== "mg"))
      issues.push({
        code: "INVALID_LIMIT",
        message: "Limits require finite mg values or explicit null pending review.",
      });
  }
  if (
    !draft.formulationId ||
    draft.permittedFormulations.some(
      (form) =>
        !form.formulationId.trim() ||
        !draft.permittedRoutes.includes(form.administrationRoute) ||
        (form.dosageForm === "LIQUID" &&
          (!form.concentrationMgPerMl ||
            !Number.isFinite(form.concentrationMgPerMl) ||
            form.concentrationMgPerMl <= 0)) ||
        (form.dosageForm === "TABLET" &&
          (!form.tabletStrengthMg || !Number.isFinite(form.tabletStrengthMg) || form.tabletStrengthMg <= 0)),
    )
  )
    issues.push({
      code: "INCOMPLETE_FORMULATION",
      message: "Check each product, route and applicable explicit strength.",
    });
  if (
    new Set(draft.sourceIds).size !== draft.sourceIds.length ||
    draft.sourceIds.some((id) => !id.trim() || sources.filter((source) => source.sourceId === id).length > 1)
  )
    issues.push({ code: "AMBIGUOUS_SOURCES", message: "Each source id must identify exactly one record." });
  if (
    draft.extraction &&
    (!draft.sourceIds.includes(draft.extraction.extractId) ||
      !sources.some(
        (source) =>
          source.sourceId === draft.extraction?.extractId &&
          source.pageNumber &&
          source.relevantSection &&
          /^[a-f0-9]{64}$/.test(draft.extraction!.documentSha256) &&
          source.notes?.includes(draft.extraction!.documentSha256),
      ))
  )
    issues.push({
      code: "EXTRACTION_TRACE_LOST",
      message: "Keep the original extraction, page, locator and document digest linked.",
    });
  const linkedSources = sources.filter((source) => draft.sourceIds.includes(source.sourceId));
  if (draft.sourceIds.length === 0)
    issues.push({
      code: "MISSING_SOURCE_REFERENCES",
      message: "At least one traceable clinical source is required before submission.",
    });
  if (draft.sourceIds.some((sourceId) => !sources.some((source) => source.sourceId === sourceId)))
    issues.push({
      code: "UNKNOWN_SOURCE_REFERENCE",
      message: "Every source reference must resolve to the source registry.",
    });
  linkedSources.forEach((source) => {
    if (
      !source.sourceName.trim() ||
      !source.issuingOrganisation.trim() ||
      !source.publicationTitle.trim() ||
      !source.accessDate.trim() ||
      source.quality !== "ACCEPTABLE"
    )
      issues.push({
        code: "INCOMPLETE_SOURCE",
        message: `Source ${source.sourceId} is incomplete or has not passed source-quality assessment.`,
      });
  });
  const terminal = draft.lifecycleStatus === "APPROVED" || draft.lifecycleStatus === "ACTIVE";
  if (terminal) {
    const latest = draft.reviews.at(-1);
    if (
      !latest ||
      latest.decision !== "APPROVE" ||
      latest.protocolVersion !== draft.version ||
      !latest.professionalQualification?.trim() ||
      !latest.approvalEvidence?.trim() ||
      latest.reviewerIdentifier !== draft.approvedBy ||
      draft.approvedBy !== draft.reviewedBy ||
      latest.reviewTimestamp !== draft.approvalTimestamp ||
      latest.approvalEvidence !== draft.approvalEvidence ||
      draft.sourceIds.some((id) => !latest.sourceMaterialReviewed.includes(id)) ||
      !approvedVersion(draft, sources)
    )
      issues.push({
        code: "UNTRUSTED_APPROVAL",
        message: "No authenticated qualified approval for this exact content, version and source set.",
      });
    if (
      !draft.duration.trim() ||
      !draft.administrationInstructions.trim() ||
      !draft.requiredClinicalChecks.length ||
      !draft.maximumSingleDose ||
      !draft.maximumDailyDose ||
      linkedSources.some(
        (source) =>
          !(source.publicationVersion || source.publicationDate) ||
          !(source.pageNumber || source.relevantSection),
      )
    )
      issues.push({
        code: "INCOMPLETE_RELEASE",
        message:
          "Review duration, administration, clinical checks, limits, edition and source location before release.",
      });
    if (
      !draft.reviewedBy.trim() ||
      !draft.reviewDate.trim() ||
      !draft.reviewComments.trim() ||
      !draft.approvalEvidence.trim()
    )
      issues.push({
        code: "INCOMPLETE_APPROVAL_RECORD",
        message:
          "Reviewer, review date, review comments, and approval evidence are required before approval or activation.",
      });
  }
  if (issues.length) return { status: "STRUCTURALLY_INVALID", issues };
  if (!terminal) return { status: "CLINICALLY_UNREVIEWED", issues: [] };
  return { status: "CLINICALLY_APPROVED", issues: [] };
}

export function canSubmitProtocol(
  draft: ProtocolDraft,
  sources: readonly ClinicalSource[],
): ProtocolValidationResult {
  const result = validateProtocolStructure(draft, sources);
  return result.status === "STRUCTURALLY_INVALID" ? result : { ...result, status: "STRUCTURALLY_VALID" };
}
