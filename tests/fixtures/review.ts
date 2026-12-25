import { protocolTemplates } from "@/data/protocol-templates";
import type { ClinicalSource, ProtocolDraft } from "@/modules/protocol/types";
import { clinicalFields, type Extract } from "@/data/card-extracts";
import type { Observation } from "@/modules/protocol/review/store";

export const source: ClinicalSource = {
  sourceId: "source-test",
  sourceName: "Synthetic source fixture",
  issuingOrganisation: "Synthetic test fixture",
  sourceType: "GOVERNMENT_GUIDELINE",
  publicationTitle: "Synthetic protocol testing source",
  publicationVersion: "test-1",
  accessDate: "2026-01-01",
  quality: "ACCEPTABLE",
};
export function completeDraft(): ProtocolDraft {
  return {
    ...protocolTemplates[0],
    protocolId: "synthetic-protocol-v1",
    medicationId: "synthetic-medication",
    protocolName: "Synthetic protocol",
    indication: "Synthetic indication",
    indicationDescription: "Test-only indication",
    version: "1.0.0",
    doseBasis: "FIXED_DOSE",
    doseValue: 1,
    doseUnit: "mg",
    frequency: { dosesPerDay: 1, label: "synthetic frequency" },
    roundingPolicy: { mode: "NONE", description: "Synthetic test policy" },
    minimumAgeMonths: 0,
    maximumAgeMonths: 216,
    minimumWeightKg: 1,
    maximumWeightKg: 100,
    permittedRoutes: ["synthetic-route"],
    permittedFormulations: [
      {
        formulationId: "synthetic-formulation",
        dosageForm: "OTHER",
        administrationRoute: "synthetic-route",
        tabletSplitting: "NOT_PERMITTED",
      },
    ],
    formulationId: "synthetic-formulation",
    sourceIds: [source.sourceId],
    createdBy: "author",
    lifecycleStatus: "DRAFT",
  };
}

// Software fixture only. Never imported by app code or a release registry.
export function fakeObservation(): Observation {
  const sha = "a".repeat(64);
  const extraction: Extract = {
    ...(Object.fromEntries(clinicalFields.map((k) => [k, null])) as Record<
      (typeof clinicalFields)[number],
      null
    >),
    extractId: source.sourceId,
    sourceId: "test-document",
    genericName: "Test only",
    medicationId: "test-only" as Extract["medicationId"],
    page: 1,
    caseNumber: 1,
    row: "test row",
    status: "SOURCE_EXTRACTED",
  };
  return {
    extraction,
    source: { ...source, pageNumber: "1", relevantSection: extraction.row, notes: "SHA-256: " + sha },
    shell: {
      ...protocolTemplates[0],
      medicationId: extraction.medicationId,
      protocolId: source.sourceId,
      protocolName: "Test only",
      lifecycleStatus: "SOURCE_PENDING",
      extraction: { extractId: source.sourceId, documentSha256: sha, status: extraction.status },
      sourceIds: [source.sourceId],
      sourceAccessDate: source.accessDate,
      sourceVersion: source.publicationVersion!,
    },
  };
}
