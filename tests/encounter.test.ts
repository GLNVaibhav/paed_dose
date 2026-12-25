import assert from "node:assert/strict";
import test from "node:test";
import { availableChoices, evaluateEncounter } from "../src/modules/workflow/encounter";
import { measured, syntheticRequest } from "./fixtures/calculator-fixtures";

test("no review extracts or synthetic protocols can be selected, even by a forged request", () => {
  const patient = { ...measured, age: syntheticRequest.patientAge, weightKg: syntheticRequest.patientWeightKg };
  assert.deepEqual(availableChoices(patient), []);
  assert.equal(
    evaluateEncounter(patient, syntheticRequest.protocol.protocolId, {
      status: "NO_KNOWN_ALLERGIES_RECORDED",
      entries: [],
    }),
    null,
  );
  assert.equal(
    evaluateEncounter({ ...patient, measuredAt: "" }, "forged", {
      status: "ALLERGY_STATUS_UNKNOWN",
      entries: [],
    }),
    null,
  );
});
