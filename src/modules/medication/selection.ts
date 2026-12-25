import type { MedicationRecord } from "@/modules/medication/types";

export type MedicationSelectionStatus = "EMPTY" | "SELECTED" | "BLOCKED";

export type MedicationSelection = {
  selectedMedicationId: string | null;
  selectedFormulationId: string | null;
  selectionTimestamp: string | null;
  selectionStatus: MedicationSelectionStatus;
};

export const emptyMedicationSelection: MedicationSelection = {
  selectedMedicationId: null,
  selectedFormulationId: null,
  selectionTimestamp: null,
  selectionStatus: "EMPTY",
};

export function selectMedication(
  medication: MedicationRecord,
  now = new Date().toISOString(),
): MedicationSelection {
  if (medicationSelectionStatus(medication, true) !== "SELECTED") {
    return { ...emptyMedicationSelection, selectionStatus: "BLOCKED" };
  }
  return {
    selectedMedicationId: medication.id,
    selectedFormulationId: null,
    selectionTimestamp: now,
    selectionStatus: "SELECTED",
  };
}

export function selectFormulation(
  selection: MedicationSelection,
  formulationId: string,
  medication: MedicationRecord,
): MedicationSelection {
  const exists = medication.formulations.some((formulation) => formulation.id === formulationId);
  if (
    medication.verificationStatus !== "VERIFIED" ||
    selection.selectionStatus !== "SELECTED" ||
    !exists ||
    selection.selectedMedicationId !== medication.id
  )
    return { ...selection, selectedFormulationId: null };
  return { ...selection, selectedFormulationId: formulationId };
}

export function clearMedicationSelection(): MedicationSelection {
  return { ...emptyMedicationSelection };
}

export function medicationSelectionStatus(
  medication: MedicationRecord | null,
  hasPatient: boolean,
): MedicationSelectionStatus {
  if (!medication) return "EMPTY";
  return !hasPatient || medication.verificationStatus !== "VERIFIED" ? "BLOCKED" : "SELECTED";
}
