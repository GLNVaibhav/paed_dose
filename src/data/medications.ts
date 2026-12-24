import { medicationSources } from "@/data/medication-sources";
import type { Medication, MedicationRecord } from "@/modules/medication/types";

const pendingDescription = "Catalogue placeholder pending traceable source verification.";

// M3 intentionally contains no guessed brands, strengths, concentrations,
// formulations, routes, or dose-related details.
export const medicationRecords = [
  ["paracetamol", "Paracetamol", "Fever & Pain"],
  ["ibuprofen", "Ibuprofen", "Fever & Pain"],
  ["cetirizine", "Cetirizine", "Allergy & Itch"],
  ["levocetirizine", "Levocetirizine", "Allergy & Itch"],
  ["ors", "ORS", "Diarrhoea & Vomiting"],
  ["zinc", "Zinc", "Diarrhoea & Vomiting"],
  ["ondansetron", "Ondansetron", "Diarrhoea & Vomiting"],
  ["metronidazole", "Metronidazole", "Antibiotics"],
  ["albendazole", "Albendazole", "Other Common Medicines"],
  ["iron-preparations", "Iron preparations", "Other Common Medicines"],
  ["amoxicillin", "Amoxicillin", "Antibiotics"],
  ["amoxicillin-clavulanate", "Amoxicillin + Clavulanate", "Antibiotics"],
  ["azithromycin", "Azithromycin", "Antibiotics"],
  ["cefixime", "Cefixime", "Antibiotics"],
  ["salbutamol", "Salbutamol", "Respiratory"],
  ["prednisolone", "Prednisolone", "Respiratory"],
] as const satisfies ReadonlyArray<[string, string, MedicationRecord["category"]]>;

export const medications: readonly MedicationRecord[] = medicationRecords.map(([id, genericName, category]) => ({
  id,
  genericName,
  brandNames: [],
  category,
  therapeuticClass: null,
  description: pendingDescription,
  formulations: [],
  administrationRoutes: [],
  contraindicationReference: null,
  sourceReferenceIds: [],
  verificationStatus: "UNVERIFIED",
  lastReviewedAt: null,
}));

export function getMedications(): Medication[] {
  return medications.map((medication) => ({
    ...medication,
    sourceReferences: medication.sourceReferenceIds
      .map((sourceId) => medicationSources.find((source) => source.id === sourceId))
      .filter((source): source is (typeof medicationSources)[number] => Boolean(source)),
  }));
}
