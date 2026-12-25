import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ReviewStore } from "@/modules/protocol/review/store";
import { importRegistry } from "@/modules/protocol/review/registry";
import { createNewProtocolVersion } from "@/modules/protocol/workflow";
import { extracts } from "@/data/card-extracts";
import { contentSchema } from "@/modules/protocol/review/commands";
import { fakeObservation, source, completeDraft } from "./fixtures/review";

const author = { role: "AUTHOR", subject: "test-author" } as const;
const reviewer = { role: "REVIEWER", subject: "test-reviewer" } as const;
const protocolId = source.sourceId;
const command = (action: string, expectedRevision: number) => ({ action, protocolId, expectedRevision });
const decision = (expectedRevision: number) => ({
  ...command("REQUEST_REVISION", expectedRevision),
  comments: "Check test evidence.",
});
function save(expectedRevision: number) {
  // Reuse the existing arithmetic fixture; no catalogue product or clinical claim.
  const content = {
    ...completeDraft(),
    maximumSingleDose: { value: 1, unit: "mg" },
    maximumDailyDose: { value: 1, unit: "mg" },
    duration: "test only",
    administrationInstructions: "test only",
    requiredClinicalChecks: ["test check"],
  };
  const changes = contentSchema.parse(
    Object.fromEntries(Object.entries(content).filter(([key]) => key in contentSchema.shape)),
  );
  return { ...command("SAVE", expectedRevision), changes };
}
function setup() {
  const store = new ReviewStore(":memory:");
  store.importObservation(fakeObservation());
  return store;
}
test("registry import is durable, non-executable and does not upgrade the card", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "review-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "review.db");
  const first = new ReviewStore(file);
  importRegistry(first);
  first.close();
  const second = new ReviewStore(file);
  t.after(() => second.close());
  importRegistry(second);
  assert.equal(extracts.length, 38);
  for (const item of extracts) {
    const { events, extraction, source } = second.history(item.extractId);
    assert.deepEqual(extraction, item);
    assert.equal(source.quality, "NOT_ASSESSED");
    assert.equal(events.length, 1);
    assert.equal(events[0].draft.doseValue, null);
    assert.equal(events[0].draft.lifecycleStatus, "SOURCE_PENDING");
  }
  const id = extracts[0].extractId;
  second.execute(author, { ...save(1), protocolId: id });
  assert.throws(() => second.execute(author, { ...command("SUBMIT", 2), protocolId: id }), /quality/);
  assert.equal(second.history(id).events.length, 2);
  const sql = new DatabaseSync(file);
  t.after(() => sql.close());
  assert.throws(() => sql.exec("UPDATE revisions SET event='{}'"), /append only/);
  assert.throws(() => sql.exec("DELETE FROM observations"), /append only/);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM release_events").get()?.n, 0);
});

test("pinned content and review survive reopen; stale decisions conflict across connections", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "review-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "review.db");
  const a = new ReviewStore(file);
  a.importObservation(fakeObservation());
  const saved = a.execute(author, save(1));
  assert.equal(saved.draft.lifecycleStatus, "DRAFT");
  assert.equal(saved.draft.createdBy, author.subject);
  assert.throws(() => a.execute(author, save(1)), /Version changed/);
  const submitted = a.execute(author, command("SUBMIT", 2));
  assert.equal(submitted.draft.lifecycleStatus, "UNDER_CLINICAL_REVIEW");
  const b = new ReviewStore(file);
  assert.equal(b.history(protocolId).events.at(-1)?.revision, 3);
  assert.throws(() => a.execute(author, save(3)), /locked/);
  assert.throws(() => a.execute({ ...reviewer, subject: author.subject }, decision(3)), /contributor/);
  const first = a.execute(reviewer, decision(3));
  assert.equal(first.draft.lifecycleStatus, "REVISION_REQUIRED");
  assert.throws(
    () => b.execute({ ...reviewer, subject: "second" }, { ...decision(3), action: "REJECT" }),
    /Version changed/,
  );
  assert.throws(() => b.execute(reviewer, { ...decision(4), action: "REJECT" }), /current lifecycle/);
  assert.throws(() => b.execute(author, command("SUBMIT", 4)), /draft/);
  const edited = b.execute(author, {
    ...command("SAVE", 4),
    changes: { indicationDescription: "test change" },
  });
  assert.equal(edited.draft.reviews.length, 0);
  assert.notEqual(edited.draft.version, submitted.draft.version);
  b.execute(author, command("SUBMIT", 5));
  b.execute(reviewer, { ...decision(6), action: "REJECT" });
  a.close();
  b.close();
  const reopened = new ReviewStore(file);
  t.after(() => reopened.close());
  const history = reopened.history(protocolId);
  assert.deepEqual(
    history.events.map((e) => e.revision),
    [1, 2, 3, 4, 5, 6, 7],
  );
  const review = history.events[3].draft.reviews[0];
  assert.equal(review.reviewerIdentifier, reviewer.subject);
  assert.equal(review.comments, decision(3).comments);
  assert.equal(review.protocolVersion, submitted.draft.version);
  assert.equal(review.reviewTimestamp, first.at);
  assert.deepEqual(review.sourceMaterialReviewed, []);
  assert.deepEqual(history.events[3].draft.sourceIds, [protocolId]);
  assert.equal(history.events[3].draft.sourceVersion, history.source.publicationVersion);
  assert.deepEqual(history.events[3].draft.extraction, submitted.draft.extraction);
  assert.deepEqual(history.source, fakeObservation().source);
  assert.deepEqual(history.events[2], submitted);
  assert.equal(history.events[6].draft.lifecycleStatus, "REJECTED");
  assert.throws(() => reopened.execute(author, save(7)), /locked/);
});

test("invalid provenance, incomplete content, forged authority and self-review fail closed", (t) => {
  const db = setup();
  t.after(() => db.close());
  const item = fakeObservation();
  assert.throws(
    () => db.importObservation({ ...item, extraction: { ...item.extraction, row: "changed" } }),
    /Evidence changed/,
  );
  assert.throws(
    () => db.importObservation({ ...item, shell: { ...item.shell, sourceVersion: "changed" } }),
    /does not match/,
  );
  assert.throws(() => db.execute(reviewer, save(1)), /not permitted/);
  for (const changes of [
    { createdBy: "other" },
    { sourceIds: [] },
    { extraction: null },
    { approvalEvidence: "claimed" },
    { lifecycleStatus: "APPROVED" },
    { reviews: [] },
    { doseValue: Infinity },
  ]) {
    assert.throws(() => db.execute(author, { ...command("SAVE", 1), changes }), /Invalid review command/);
  }
  db.execute(author, { ...command("SAVE", 1), changes: { protocolName: "Incomplete" } });
  assert.throws(() => db.execute(author, command("SUBMIT", 2)), /Missing/);
  db.execute(author, save(2));
  db.execute(author, command("SUBMIT", 3));
  for (const action of ["APPROVE", "ACTIVATE", "RELEASE"]) {
    for (const actor of [author, reviewer])
      assert.throws(() => db.execute(actor, command(action, 4)), /Invalid review command/);
  }
  for (const extra of [
    { comments: " " },
    { activationAuthorized: true },
    { reviewerIdentifier: "someone" },
    { professionalQualification: "typed" },
    { sourceMaterialReviewed: [protocolId] },
  ])
    assert.throws(() => db.execute(reviewer, { ...decision(4), ...extra }), /Invalid review command/);
  assert.equal(db.history(protocolId).events.length, 4);
});

test("a new version of an approved-shaped draft cannot inherit a decision or approval metadata", () => {
  const previous = {
    ...completeDraft(),
    lifecycleStatus: "APPROVED" as const,
    approvedBy: "untrusted",
    approvalTimestamp: "old",
    approvalEvidence: "untrusted",
    reviewedBy: "other",
    submittedBy: "author",
    reviewDate: "old",
    reviewerQualification: "typed",
  };
  const next = createNewProtocolVersion(previous, "2");
  assert.equal(next.lifecycleStatus, "DRAFT");
  assert.equal(next.previousVersionId, previous.protocolId);
  assert.deepEqual(next.reviews, []);
  for (const name of [
    "approvedBy",
    "approvalTimestamp",
    "approvalEvidence",
    "reviewedBy",
    "reviewerQualification",
    "reviewDate",
    "submittedBy",
  ] as const)
    assert.equal(next[name], "");
});
