import type { MedicationCategory, VerificationStatus } from "@/modules/medication/types";

export type SearchableMedication = {
  genericName: string;
  brandNames: string[];
  category: MedicationCategory;
  verificationStatus: VerificationStatus;
  formulations: { dosageForm: string }[];
  administrationRoutes: string[];
};

export type MedicationFilters = {
  query: string;
  category: MedicationCategory | "ALL";
  verificationStatus: VerificationStatus | "ALL";
  dosageForm: string | "ALL";
  administrationRoute: string | "ALL";
  formulationAvailability: "ALL" | "WITH_FORMULATION" | "WITHOUT_FORMULATION";
};

export function filterMedications<T extends SearchableMedication>(medications: readonly T[], filters: MedicationFilters): T[] {
  const query = filters.query.trim().toLowerCase();
  return medications.filter((medication) => {
    const matchesQuery = !query || medication.genericName.toLowerCase().includes(query) || medication.brandNames.some((brand) => brand.toLowerCase().includes(query));
    const matchesCategory = filters.category === "ALL" || medication.category === filters.category;
    const matchesStatus = filters.verificationStatus === "ALL" || medication.verificationStatus === filters.verificationStatus;
    const matchesDosageForm = filters.dosageForm === "ALL" || medication.formulations.some((formulation) => formulation.dosageForm === filters.dosageForm);
    const matchesRoute = filters.administrationRoute === "ALL" || medication.administrationRoutes.includes(filters.administrationRoute);
    const hasFormulation = medication.formulations.length > 0;
    const matchesAvailability = filters.formulationAvailability === "ALL" || (filters.formulationAvailability === "WITH_FORMULATION" ? hasFormulation : !hasFormulation);
    return matchesQuery && matchesCategory && matchesStatus && matchesDosageForm && matchesRoute && matchesAvailability;
  });
}

export function getMedicationFilterOptions(medications: readonly SearchableMedication[]): { dosageForms: string[]; administrationRoutes: string[] } {
  return {
    dosageForms: Array.from(new Set(medications.flatMap((medication) => medication.formulations.map((formulation) => formulation.dosageForm)))).sort(),
    administrationRoutes: Array.from(new Set(medications.flatMap((medication) => medication.administrationRoutes))).sort(),
  };
}
