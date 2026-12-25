import { cardDocument } from "./card-document";
import { extracts } from "./card-extracts";
import type { ProtocolDraft } from "@/modules/protocol/types";

function template(protocolId: string, medicationId: string, protocolName: string): ProtocolDraft {
  return {
    protocolId, medicationId, protocolName, indication: "", indicationDescription: "", version: "0.1.0",
    minimumAgeMonths: null, maximumAgeMonths: null, minimumWeightKg: null, maximumWeightKg: null,
    doseBasis: null, doseValue: null, doseUnit: null, frequency: null, roundingPolicy: null, maximumSingleDose: null, maximumDailyDose: null,
    permittedRoutes: [], permittedFormulations: [], formulationId: null, concentration: null, concentrationUnit: null,
    administrationInstructions: "", duration: "", contraindicationReferences: [], interactionReferences: [], requiredClinicalChecks: [],
    sourceIds: [], sourceVersion: "", sourcePublicationDate: "", sourceAccessDate: "", reviewDate: "",
    createdBy: "", submittedBy: "", reviewedBy: "", reviewerRole: "", reviewerQualification: "", approvedBy: "", approvalTimestamp: "", reviewComments: "", approvalEvidence: "",
    lifecycleStatus: "DRAFT", previousVersionId: null, reviews: [],
  };
}

// Research-priority templates only. They contain no clinical values and are not production protocols.
export const protocolTemplates: readonly ProtocolDraft[] = [
  template("template-paracetamol", "paracetamol", "Paracetamol protocol template"),
  template("template-ibuprofen", "ibuprofen", "Ibuprofen protocol template"),
  template("template-cetirizine", "cetirizine", "Cetirizine protocol template"),
  template("template-amoxicillin", "amoxicillin", "Amoxicillin protocol template"),
  template("template-ondansetron", "ondansetron", "Ondansetron protocol template"),
];

// Link evidence without copying a single numeric instruction into a draft.
// Extracts remain immutable observations even after a draft goes into review.
export const sourceDrafts: readonly ProtocolDraft[] = extracts.map(entry => ({
  ...template(entry.extractId, entry.medicationId, [entry.genericName, entry.indication, entry.row, entry.ageEligibility, entry.frequency].filter(Boolean).join(" · ")),
  extraction: { extractId: entry.extractId, documentSha256: cardDocument.sha256, status: entry.status },
  sourceIds: [entry.extractId],
  sourceVersion: cardDocument.edition,
  sourceAccessDate: "2026-12-25",
  indication: entry.indication ?? "",
  lifecycleStatus: "SOURCE_PENDING",
}));
