import assert from "node:assert/strict";
import test from "node:test";
import { availableChoices, evaluateEncounter } from "../src/modules/workflow/encounter";
import { measured, syntheticRequest } from "./fixtures/calculator-fixtures";

import {
  withinReleaseWindow,
  releasedProtocols,
  currentReleaseExpiry,
  type ReleaseWindow,
} from "@/modules/protocol/authority";

test("no review extracts or synthetic protocols can be selected, even by a forged request", () => {
  const patient = {
    ...measured,
    age: syntheticRequest.patientAge,
    weightKg: syntheticRequest.patientWeightKg,
  };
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

test("release validity is exact-version, start inclusive, expiry exclusive, and terminal on withdrawal", () => {
  const window: ReleaseWindow = {
    protocolId: "test-policy",
    version: "test-version",
    effectiveAt: 10,
    expiresAt: 20,
    withdrawnAt: null,
    revokedAt: null,
  };
  const current = (policy: ReleaseWindow | null, at = 15) =>
    withinReleaseWindow(policy, "test-policy", "test-version", at);
  assert.equal(current(window, 10), true);
  assert.equal(current(window, 19), true);
  for (const at of [9, 20, 21, NaN, Infinity]) assert.equal(current(window, at), false);
  for (const policy of [
    null,
    { ...window, version: "edited" },
    { ...window, protocolId: "other" },
    { ...window, withdrawnAt: 12 },
    { ...window, revokedAt: 10 },
    { ...window, expiresAt: NaN },
    { ...window, expiresAt: Infinity },
    { ...window, withdrawnAt: undefined } as unknown as ReleaseWindow,
  ]) {
    assert.equal(current(policy), false);
  }
  assert.equal(
    currentReleaseExpiry({ ...syntheticRequest.protocol, ...window, lifecycleStatus: "ACTIVE" }),
    null,
  );
  assert.deepEqual(releasedProtocols(), []);
  const patient = {
    ...measured,
    age: syntheticRequest.patientAge,
    weightKg: syntheticRequest.patientWeightKg,
  };
  assert.deepEqual(availableChoices(patient), []);
});
