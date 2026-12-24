import assert from "node:assert/strict";
import test from "node:test";
import { clinicalSources } from "@/data/protocol-sources";
import { protocolTemplates } from "@/data/protocol-templates";
import { activateProtocol, archiveProtocol, createNewProtocolVersion, recordReview, submitProtocol, toCalculationReadyProtocol } from "@/modules/protocol/workflow";
import type { ClinicalSource, ProtocolDraft, ProtocolReview } from "@/modules/protocol/types";
import { validateProtocolStructure } from "@/modules/protocol/validation";

const source: ClinicalSource = { sourceId: "source-test", sourceName: "Synthetic source fixture", issuingOrganisation: "Synthetic test fixture", sourceType: "GOVERNMENT_GUIDELINE", publicationTitle: "Synthetic protocol testing source", publicationVersion: "test-1", accessDate: "2026-01-01", quality: "ACCEPTABLE" };
const medication = { id: "synthetic-medication", genericName: "Synthetic medication", brandNames: [], category: "Fever & Pain" as const, therapeuticClass: null, description: "Test only", formulations: [], administrationRoutes: [], contraindicationReference: null, sourceReferenceIds: [], verificationStatus: "VERIFIED" as const, lastReviewedAt: "2026-01-01" };

function completeDraft(): ProtocolDraft {
  return { ...protocolTemplates[0], protocolId: "synthetic-protocol-v1", medicationId: medication.id, protocolName: "Synthetic protocol", indication: "Synthetic indication", indicationDescription: "Test-only indication", version: "1.0.0", doseBasis: "FIXED_DOSE", doseValue: 1, doseUnit: "mg", frequency: { dosesPerDay: 1, label: "synthetic frequency" }, roundingPolicy: { mode: "NONE", description: "Synthetic test policy" }, minimumAgeMonths: 0, maximumAgeMonths: 216, minimumWeightKg: 1, maximumWeightKg: 100, permittedRoutes: ["synthetic-route"], permittedFormulations: [{ formulationId: "synthetic-formulation", dosageForm: "OTHER", administrationRoute: "synthetic-route", tabletSplitting: "NOT_PERMITTED" }], formulationId: "synthetic-formulation", sourceIds: [source.sourceId], createdBy: "author", lifecycleStatus: "DRAFT" };
}

test("templates are empty and structurally incomplete", () => {
  assert.equal(protocolTemplates.length, 5);
  assert.deepEqual(protocolTemplates.map((template) => template.medicationId), ["paracetamol", "ibuprofen", "cetirizine", "amoxicillin", "ondansetron"]);
  assert.equal(validateProtocolStructure(protocolTemplates[0], clinicalSources).status, "STRUCTURALLY_INVALID");
});

test("structural validation rejects invalid units and boundaries", () => {
  const invalid = { ...completeDraft(), doseUnit: "ml" as "mg", minimumAgeMonths: 12, maximumAgeMonths: 3, minimumWeightKg: 5, maximumWeightKg: 2 };
  const result = validateProtocolStructure(invalid, [source]);
  assert.ok(result.issues.some((issue) => issue.code === "UNSUPPORTED_DOSE_UNIT"));
  assert.ok(result.issues.some((issue) => issue.code === "INVALID_AGE_BOUNDARIES"));
  assert.ok(result.issues.some((issue) => issue.code === "INVALID_WEIGHT_BOUNDARIES"));
});

test("submission requires sources and moves a complete draft into review", () => {
  const missingSource = submitProtocol(completeDraft(), [], "author");
  assert.equal(missingSource.protocol?.lifecycleStatus, "DRAFT");
  assert.ok(missingSource.issues.some((issue) => issue.code === "UNKNOWN_SOURCE_REFERENCE"));
  const submitted = submitProtocol(completeDraft(), [source], "author");
  assert.equal(submitted.protocol?.lifecycleStatus, "UNDER_CLINICAL_REVIEW");
});

test("review requests revision and rejection cannot activate a protocol", () => {
  const submitted = submitProtocol(completeDraft(), [source], "author").protocol!;
  const review: ProtocolReview = { reviewId: "review-1", reviewerIdentifier: "reviewer", reviewerRole: "clinical reviewer", professionalQualification: "supplied in fixture", reviewTimestamp: "2026-01-02T00:00:00.000Z", protocolVersion: submitted.version, sourceMaterialReviewed: [source.sourceId], decision: "REQUEST_REVISION", comments: "Synthetic revision request", revisionRequests: ["Synthetic revision request"] };
  const revised = recordReview(submitted, review, [source]);
  assert.equal(revised.protocol?.lifecycleStatus, "REVISION_REQUIRED");
  const rejected = recordReview(submitted, { ...review, decision: "REJECT", comments: "Synthetic rejection", revisionRequests: [] }, [source]);
  assert.equal(rejected.protocol?.lifecycleStatus, "REJECTED");
  assert.ok(activateProtocol({ draft: rejected.protocol!, medication, sources: [source], activationAuthorized: true }).issues.some((issue) => issue.code === "NOT_APPROVED"));
});

test("approval requires complete evidence and activation remains fail-closed", () => {
  const submitted = submitProtocol(completeDraft(), [source], "author").protocol!;
  const review: ProtocolReview = { reviewId: "review-2", reviewerIdentifier: "reviewer", reviewerRole: "clinical reviewer", professionalQualification: "supplied in fixture", reviewTimestamp: "2026-01-02T00:00:00.000Z", protocolVersion: submitted.version, sourceMaterialReviewed: [source.sourceId], decision: "APPROVE", comments: "Synthetic approval", revisionRequests: [], approvalEvidence: "Synthetic evidence reference" };
  const approved = recordReview({ ...submitted, reviewedBy: "reviewer", reviewerRole: "clinical reviewer", reviewerQualification: "supplied in fixture", reviewDate: "2026-01-02", reviewComments: "Synthetic approval", approvalEvidence: "Synthetic evidence reference" }, review, [source]);
  assert.equal(approved.protocol?.lifecycleStatus, "APPROVED");
  const blocked = activateProtocol({ draft: approved.protocol!, medication, sources: [source], activationAuthorized: false });
  assert.equal(blocked.protocol, approved.protocol);
  assert.ok(blocked.issues.some((issue) => issue.code === "ACTIVATION_AUTHORIZATION_REQUIRED"));
  assert.equal(toCalculationReadyProtocol(approved.protocol!, [source], medication), null);
  const ready = toCalculationReadyProtocol(approved.protocol!, [source], medication, true);
  assert.equal(ready?.verificationStatus, "VERIFIED");
  assert.equal(ready?.protocolVersion, "1.0.0");
});

test("new versions preserve lineage and archive blocks future use", () => {
  const active = { ...completeDraft(), lifecycleStatus: "ACTIVE" as const };
  const next = createNewProtocolVersion(active, "2.0.0");
  assert.equal(next.lifecycleStatus, "DRAFT");
  assert.equal(next.previousVersionId, active.protocolId);
  const archived = archiveProtocol(active);
  assert.equal(archived.protocol?.lifecycleStatus, "ARCHIVED");
});
