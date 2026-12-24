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
