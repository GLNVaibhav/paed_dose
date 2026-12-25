import type { medicationRecords } from "./medications";
import { cardDocument } from "./card-document";

// Review observations only. Never cast to a DosageProtocol or import in M4/M5.
// All columns in an observation share the printed row/case locator. Unstated
// fields stay null, including route even where a preparation suggests one.
type CatalogueId = typeof medicationRecords[number][0];
export const clinicalFields = [
  "indication", "ageEligibility", "doseBasis", "perKgPerDose", "perKgPerDay", "otherAmount",
  "frequency", "route", "duration", "maximumSingleDose", "maximumDailyDose",
  "formulation", "concentration", "strength", "contraindications", "precautions", "reviewNote",
] as const;
type Field = typeof clinicalFields[number];
type Observations = Record<Field, string | null>;
export type Extract = Observations & {
  extractId: string;
  medicationId: CatalogueId;
  genericName: string;
  sourceId: string;
  page: 1 | 2;
  caseNumber: number;
  row: string;
  status: "SOURCE_EXTRACTED";
};

function row(medicationId: CatalogueId, genericName: string, page: 1 | 2, locator: string,
  common: Partial<Observations> = {}) {
  return (variant: string, caseNumber: number, details: Partial<Observations>): Extract => ({
    ...Object.fromEntries(clinicalFields.map(key => [key, null])) as Observations,
    ...common, ...details, medicationId, genericName, page, caseNumber, row: locator,
    sourceId: cardDocument.id, extractId: [cardDocument.id, page, medicationId, variant].join(":"),
    status: "SOURCE_EXTRACTED",
  });
}

const paracetamol = (strength: string) => row("paracetamol", "Paracetamol", 1, strength, { concentration: strength });
const fever = { indication: "Fever and pain (heading)", doseBasis: "mg/kg/dose", perKgPerDose: "15 mg/kg/dose", frequency: "6-hourly; at most 4 doses/day" };
const cetirizine = row("cetirizine", "Cetirizine", 1, "5 mg/5 mL", { indication: "Allergy and itch (heading)", concentration: "5 mg/5 mL", doseBasis: "By age" });
const levocetirizine = row("levocetirizine", "Levocetirizine", 1, "2.5 mg/5 mL", { indication: "Allergy and itch (heading)", concentration: "2.5 mg/5 mL", doseBasis: "By age" });
const ors = row("ors", "ORS (low osmolarity)", 1, "Plan B then A", { formulation: "Sachet", precautions: "1 sachet in 1 litre (printed product only)" });
const zinc = row("zinc", "Zinc", 1, "20 mg/5 mL", { concentration: "20 mg/5 mL", indication: "Diarrhoea", frequency: "Once daily", duration: "14 days" });
const deworming = row("albendazole", "Albendazole", 1, "400 mg tablet", { formulation: "Tablet", strength: "400 mg", indication: "Deworming", doseBasis: "By age", frequency: "Single dose; deworming every 6 months" });
const iron = row("iron-preparations", "Iron: IFA", 1, "IFA", { indication: "Anaemia", reviewNote: "Partial match: IFA only. Verify component, AMB bands and preparation." });

const amoxicillin = row("amoxicillin", "Amoxicillin", 2, "250 mg/5 mL", { concentration: "250 mg/5 mL", doseBasis: "mg/kg/dose", frequency: "12-hourly" });
const respiratory = { perKgPerDose: "40 mg/kg/dose", maximumSingleDose: "1 g" };
const combination = { doseBasis: "mg/kg/dose", frequency: "12-hourly" };
const azithromycin = row("azithromycin", "Azithromycin", 2, "200 mg/5 mL", { concentration: "200 mg/5 mL" });
const cefixime = row("cefixime", "Cefixime", 2, "100 mg/5 mL", { concentration: "100 mg/5 mL", frequency: "12-hourly", doseBasis: "mg/kg/dose" });
const infection = { ageEligibility: "Over 6 months", perKgPerDose: "4 mg/kg/dose" };
const prednisolone = row("prednisolone", "Prednisolone", 2, "Asthma attack", {
  indication: "Asthma attack", formulation: "Tablets", strength: "5, 10, 20 mg", doseBasis: "mg/kg range",
  otherAmount: "1–2 mg/kg", frequency: "Once daily", duration: "3–5 days",
  reviewNote: "Age-specific ceiling printed as max without an explicit single/day basis. Range requires review.",
});

export const extracts: readonly Extract[] = [
  paracetamol("100 mg/mL")("drops", 15, { ...fever, formulation: "Drops", precautions: "If fever over 38.5 °C or distressed" }),
  paracetamol("120 mg/5 mL")("120", 15, fever),
  paracetamol("250 mg/5 mL")("250", 15, { ...fever, maximumSingleDose: "1 g", reviewNote: "Do not apply these columns to the separate dengue note." }),
  paracetamol("250 mg/5 mL")("dengue", 20, { indication: "Dengue", doseBasis: "mg/kg", otherAmount: "10 mg/kg", reviewNote: "No separate interval or dose period specified for this exception." }),
  row("ibuprofen", "Ibuprofen", 1, "100 mg/5 mL")("pain", 15, {
    indication: "Fever and pain (heading)", concentration: "100 mg/5 mL", ageEligibility: "6 months or older",
    doseBasis: "mg/kg/dose", perKgPerDose: "10 mg/kg/dose", frequency: "8-hourly", maximumSingleDose: "400 mg",
    precautions: "After food", contraindications: "Dengue or dehydration",
  }),
  cetirizine("younger", 82, { ageEligibility: "6 months–2 years", frequency: "Once daily", reviewNote: "Volume in rounded examples only; verify age endpoint." }),
  cetirizine("middle", 82, { ageEligibility: "2–6 years", frequency: "Twice daily", reviewNote: "Volume in rounded examples only; verify age endpoints." }),
  cetirizine("older-bid", 82, { ageEligibility: "6–12 years", frequency: "Twice daily", otherAmount: "5 mL" }),
  cetirizine("older-once", 82, { ageEligibility: "6–12 years", frequency: "Once", otherAmount: "10 mL" }),
  levocetirizine("middle", 82, { ageEligibility: "2–6 years", frequency: "Twice daily", reviewNote: "Do not reconstruct an age dose from approximate column headings." }),
  levocetirizine("older", 82, { ageEligibility: "6–12 years", frequency: "Once daily", otherAmount: "10 mL" }),
  ors("B", 51, { indication: "Plan B", doseBasis: "Volume/kg", otherAmount: "75 mL/kg", duration: "Over 4 hours", precautions: "In clinic; then Plan A. 1 sachet in 1 litre (printed product only)." }),
  ors("A-younger", 51, { indication: "Plan A after B", ageEligibility: "Under 2 years", doseBasis: "By age", otherAmount: "50–100 mL", frequency: "After each stool" }),
  ors("A-older", 51, { indication: "Plan A after B", ageEligibility: "2–10 years", doseBasis: "By age", otherAmount: "100–200 mL", frequency: "After each stool" }),
  zinc("main", 51, { reviewNote: "No base amount in directions. Examples are rounded." }),
  zinc("half", 51, { ageEligibility: "2–6 months", otherAmount: "Half dose", reviewNote: "Base not established; do not infer from weight columns." }),
  row("ondansetron", "Ondansetron", 1, "2 mg/5 mL")("once", 51, {
    indication: "Vomiting preventing ORS", concentration: "2 mg/5 mL", ageEligibility: "6 months or older",
    doseBasis: "mg/kg once", perKgPerDose: "0.15 mg/kg", frequency: "Once", maximumSingleDose: "8 mg",
    reviewNote: "The 25 kg example changes to a 4 mg tablet; do not infer splitting or a switching rule.",
  }),
  row("metronidazole", "Metronidazole", 1, "200 mg/5 mL")("amoebic", 53, {
    indication: "Amoebic dysentery", concentration: "200 mg/5 mL", doseBasis: "mg/kg/dose", perKgPerDose: "10 mg/kg/dose",
    frequency: "8-hourly", duration: "7 days", precautions: "Only when trophozoites seen",
  }),
  deworming("younger", 62, { ageEligibility: "1–2 years", otherAmount: "200 mg", reviewNote: "Age boundary overlaps; tablet splitting not established." }),
  deworming("older", 62, { ageEligibility: "2 years or older", otherAmount: "400 mg" }),
  iron("syrup", 71, { formulation: "IFA syrup", concentration: "20 mg/mL", doseBasis: "mg/kg", otherAmount: "3 mg/kg", frequency: "Once daily", precautions: "Between meals; AMB bands" }),
  iron("tablet", 71, { formulation: "Pink IFA tablet", strength: "45 mg", ageEligibility: "5–9 years", otherAmount: "1 pink IFA tablet", frequency: "Daily" }),
  amoxicillin("pneumonia", 38, { ...respiratory, indication: "Pneumonia", duration: "5 days" }),
  amoxicillin("otitis", 47, { ...respiratory, indication: "Otitis", reviewNote: "Case 38 row references Case 47 for otitis; duration not supplied." }),
  amoxicillin("strep", 46, { indication: "Strep throat", perKgPerDose: "25 mg/kg/dose", duration: "10 days", maximumDailyDose: "1 g" }),
  row("amoxicillin-clavulanate", "Co-amoxiclav", 2, "400 + 57 mg/5 mL")("standard", 49, {
    ...combination, concentration: "400 + 57 mg/5 mL", perKgPerDose: "22.5 mg/kg/dose (amoxicillin)", maximumSingleDose: "875 mg",
    reviewNote: "Only a bacterial focus heading. Verify component and product, not interchangeable with ES.",
  }),
  row("amoxicillin-clavulanate", "Co-amoxiclav ES", 2, "600 + 42.9 mg/5 mL")("ES", 47, {
    ...combination, concentration: "600 + 42.9 mg/5 mL", indication: "Otitis failing amoxicillin", perKgPerDose: "45 mg/kg/dose",
    precautions: "Not the 400/57 syrup", reviewNote: "Component not restated for ES; do not inherit another row’s basis or ceiling.",
  }),
  azithromycin("general", 24, { doseBasis: "mg/kg", otherAmount: "10 mg/kg", frequency: "Once daily", reviewNote: "Days by illness. No single indication specified." }),
  azithromycin("typhoid", 23, { indication: "Typhoid", doseBasis: "mg/kg", otherAmount: "20 mg/kg", duration: "7 days", reviewNote: "Interval not restated for exception." }),
  azithromycin("pertussis", 45, { indication: "Whooping cough", doseBasis: "mg/kg", otherAmount: "10 then 5 mg/kg", reviewNote: "Transition timing and interval unresolved." }),
  cefixime("uti", 31, { ...infection, indication: "UTI", duration: "7–10 days" }),
  cefixime("dysentery", 31, { ...infection, indication: "Dysentery", duration: "5 days" }),
  cefixime("typhoid", 23, { indication: "Typhoid", perKgPerDose: "10 mg/kg/dose", duration: "14 days" }),
  row("salbutamol", "Salbutamol", 2, "Inhaler + spacer")("inhaler", 41, {
    formulation: "Inhaler + spacer", strength: "100 mcg", frequency: "Every 20 min in first hour",
    precautions: "One puff at a time; 4 breaths each", reviewNote: "Puff ranges appear only in example columns; no mg protocol.",
  }),
  row("salbutamol", "Salbutamol", 2, "Nebulised")("nebulised", 41, {
    formulation: "Respules", route: "Nebulised", frequency: "Repeat every 20 min in first hour",
    precautions: "With oxygen if SpO₂ below 92%", reviewNote: "No explicit concentration. Rounded examples are not a weight rule.",
  }),
  prednisolone("younger", 41, { ageEligibility: "Under 2 years (cap only)", precautions: "Max 20 mg" }),
  prednisolone("middle", 41, { ageEligibility: "2–5 years (cap only)", precautions: "Max 30 mg" }),
  prednisolone("older", 41, { ageEligibility: "6–11 years (cap only)", precautions: "Max 40 mg" }),
];

export function missingFields(record: Extract) {
  return clinicalFields.filter(key => key !== "reviewNote" && record[key] === null);
}
