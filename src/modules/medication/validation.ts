import type { MedicationRecord } from "@/modules/medication/types";

export function validateMedicationRecord(record: MedicationRecord): string[] {
  const errors: string[] = [];
  if (!record.id.trim()) errors.push("Medication id is required.");
  if (!record.genericName.trim()) errors.push("Generic name is required.");
  if (!record.category) errors.push("Medication category is required.");
  if (!record.verificationStatus) errors.push("Verification status is required.");
  if (record.verificationStatus !== "VERIFIED" && record.formulations.length > 0) errors.push("Unverified records cannot expose formulations.");
  if (record.verificationStatus !== "VERIFIED" && record.administrationRoutes.length > 0) errors.push("Unverified records cannot expose administration routes.");
  return errors;
}

export function validateMedicationCatalogue(records: readonly MedicationRecord[]): string[] {
  return records.flatMap((record) => validateMedicationRecord(record).map((error) => `${record.id}: ${error}`));
}
