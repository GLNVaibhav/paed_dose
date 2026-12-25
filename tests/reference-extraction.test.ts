import assert from "node:assert/strict";
import test from "node:test";
import { cardDocument } from "../src/data/card-document";
import { extracts, clinicalFields, missingFields } from "../src/data/card-extracts";
import { medicationRecords, medications } from "../src/data/medications";
import { clinicalSources } from "../src/data/protocol-sources";

test("all existing medicines have isolated source observations, not verified products", () => {
  assert.equal(medicationRecords.length, 16);
  assert.deepEqual(new Set(extracts.map(r => r.medicationId)), new Set(medicationRecords.map(([key]) => key)));
  assert.equal(new Set(extracts.map(r => r.extractId)).size, extracts.length);
  assert.equal(cardDocument.quality, "NOT_ASSESSED");
  assert.match(cardDocument.sha256, /^[a-f0-9]{64}$/);
  for (const entry of extracts) {
    assert.equal(entry.status, "SOURCE_EXTRACTED");
    assert.equal(entry.sourceId, cardDocument.id);
    assert.ok(entry.page === 1 || entry.page === 2);
    assert.ok(entry.row && entry.caseNumber && entry.genericName);
    assert.ok(clinicalFields.every(key => entry[key] === null || entry[key]?.trim()));
    assert.ok(missingFields(entry).length > 0);
    assert.ok(!("prescribedDoseValue" in entry));
  }
  assert.ok(medications.every(m => m.verificationStatus === "UNVERIFIED" && !m.formulations.length));
  assert.ok(!clinicalSources.some(s => s.sourceId === cardDocument.id && s.quality === "ACCEPTABLE"));
});

test("indications, products and missing fields are preserved without inheriting adjacent values", () => {
  const antibiotic = extracts.filter(e => e.medicationId === "amoxicillin");
  assert.equal(new Set(antibiotic.map(e => e.indication)).size, 3);
  assert.equal(antibiotic.find(e => e.indication === "Otitis")?.duration, null);
  const combinations = extracts.filter(e => e.medicationId === "amoxicillin-clavulanate");
  assert.equal(new Set(combinations.map(e => e.concentration)).size, 2);
  assert.equal(combinations[1].maximumSingleDose, null);
  assert.equal(extracts.find(e => e.medicationId === "levocetirizine")?.page, 1);
  assert.ok(extracts.filter(e => e.medicationId === "iron-preparations").every(e => e.reviewNote?.includes("Partial")));
  assert.ok(extracts.every(e => e.perKgPerDay === null));
});

test("each observation starts as a separate versioned review draft with a resolvable, unassessed source", async () => {
  const { sourceDrafts } = await import("../src/data/protocol-templates");
  const { submitProtocol } = await import("../src/modules/protocol/workflow");
  const { canSubmitProtocol } = await import("../src/modules/protocol/validation");
  assert.equal(sourceDrafts.length, extracts.length);
  for (const draft of sourceDrafts) {
    const record = extracts.find(r => r.extractId === draft.extraction!.extractId)!;
    const source = clinicalSources.find(s => s.sourceId === record.extractId)!;
    assert.equal(source.pageNumber, String(record.page));
    assert.ok(source.notes?.includes(cardDocument.sha256));
    assert.equal(source.quality, "NOT_ASSESSED");
    assert.equal(draft.doseValue, null);
    assert.equal(draft.frequency, null);
    assert.equal(draft.medicationId, record.medicationId);
    assert.equal(draft.lifecycleStatus, "SOURCE_PENDING");
    const result = submitProtocol(draft, clinicalSources, "test");
    assert.ok(result.issues.some(i => i.code === "INCOMPLETE_SOURCE"));
    assert.equal(result.protocol?.lifecycleStatus, "SOURCE_PENDING");
    assert.ok(canSubmitProtocol({ ...draft, sourceIds: [] }, clinicalSources).issues.some(i => i.code === "EXTRACTION_TRACE_LOST"));
  }
});

test("the production registry has no trusted clinical releases from this card", async () => {
  const { releasedProtocols } = await import("../src/modules/protocol/authority");
  assert.deepEqual(releasedProtocols(), []);
  assert.equal(extracts.length, 38);
  assert.equal(extracts.filter(e => e.page === 1).length, 22);
  for (const entry of extracts) {
    assert.ok(entry.extractId.startsWith(cardDocument.id + ":" + entry.page + ":" + entry.medicationId + ":"));
    assert.ok(Number.isSafeInteger(entry.caseNumber) && entry.caseNumber > 0);
  }
});
