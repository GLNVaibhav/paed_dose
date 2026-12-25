import assert from "node:assert/strict";
import test from "node:test";
import { medications } from "@/data/medications";
import { filterMedications } from "@/modules/medication/search";
import { clearMedicationSelection, selectFormulation, selectMedication } from "@/modules/medication/selection";
import { evaluateClinicalSafety } from "@/modules/safety/engine";

const baseFilters = {
  category: "ALL" as const,
  verificationStatus: "ALL" as const,
  dosageForm: "ALL",
  administrationRoute: "ALL",
  formulationAvailability: "ALL" as const,
};

test("searches generic names and returns an empty state for unknown queries", () => {
  assert.equal(filterMedications(medications, { ...baseFilters, query: "paracetamol" }).length, 1);
  assert.equal(filterMedications(medications, { ...baseFilters, query: "not-a-medicine" }).length, 0);
});

test("category, verification, and combined filters work together", () => {
  assert.equal(
    filterMedications(medications, { ...baseFilters, query: "amoxicillin", category: "Antibiotics" }).length,
    2,
  );
  assert.equal(
    filterMedications(medications, { ...baseFilters, query: "", verificationStatus: "UNVERIFIED" }).length,
    16,
  );
  assert.equal(
    filterMedications(medications, { ...baseFilters, query: "", formulationAvailability: "WITH_FORMULATION" })
      .length,
    0,
  );
});

test("selection, formulation selection, switching, and clearing are deterministic", () => {
  const first = { ...medications[0], verificationStatus: "VERIFIED" as const };
  const second = medications[1];
  const selection = selectMedication(first, "2026-01-01T00:00:00.000Z");
  assert.deepEqual(selection, {
    selectedMedicationId: first.id,
    selectedFormulationId: null,
    selectionTimestamp: "2026-01-01T00:00:00.000Z",
    selectionStatus: "SELECTED",
  });
  assert.equal(selectFormulation(selection, "missing", first).selectedFormulationId, null);
  assert.equal(selectMedication(second, "2026-01-01T00:00:01.000Z").selectedFormulationId, null);
  assert.deepEqual(clearMedicationSelection(), {
    selectedMedicationId: null,
    selectedFormulationId: null,
    selectionTimestamp: null,
    selectionStatus: "EMPTY",
  });
});

test("selected unverified medication cannot bypass the M5 safety gate", () => {
  const result = evaluateClinicalSafety({
    patient: { age: { years: 4, months: 0, days: 0 }, weightKg: 16 },
    medication: medications[0],
    formulation: null,
    protocol: null,
    allergyInformation: { status: "ALLERGY_STATUS_UNKNOWN", entries: [] },
  });
  assert.equal(result.overallStatus, "BLOCKED");
  assert.ok(result.blockingIssues.some((issue) => issue.code === "UNVERIFIED_MEDICATION"));
  assert.ok(result.blockingIssues.some((issue) => issue.code === "MISSING_PROTOCOL"));
});

test("catalogue-only records cannot create a prescribing selection", () => {
  for (const medication of medications) {
    const state = selectMedication(medication);
    assert.equal(state.selectionStatus, "BLOCKED");
    assert.equal(state.selectedMedicationId, null);
    assert.equal(selectFormulation(state, "anything", medication).selectedFormulationId, null);
  }
});
