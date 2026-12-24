import type { Medication, MedicationCategory, VerificationStatus } from "@/modules/medication/types";

export type MedicationFilters = {
  query: string;
  category: MedicationCategory | "ALL";
  verificationStatus: VerificationStatus | "ALL";
};

export function filterMedications(medications: readonly Medication[], filters: MedicationFilters): Medication[] {
  const query = filters.query.trim().toLowerCase();
  return medications.filter((medication) => {
    const matchesQuery = !query || medication.genericName.toLowerCase().includes(query) || medication.brandNames.some((brand) => brand.toLowerCase().includes(query));
    const matchesCategory = filters.category === "ALL" || medication.category === filters.category;
    const matchesStatus = filters.verificationStatus === "ALL" || medication.verificationStatus === filters.verificationStatus;
    return matchesQuery && matchesCategory && matchesStatus;
  });
}
