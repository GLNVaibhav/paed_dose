import assert from "node:assert/strict";
import test from "node:test";
import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/protocol-review/route";
import { identify } from "@/modules/protocol/review/gateway";
import { importRegistry } from "@/modules/protocol/review/registry";
import { ReviewStore } from "@/modules/protocol/review/store";
import { extracts } from "@/data/card-extracts";

const token = randomBytes(32).toString("hex");
const record = {
  subject: "engineering-test",
  role: "AUTHOR",
  digest: createHash("sha256").update(token).digest("hex"),
  expiresAt: new Date(Date.now() + 60000).toISOString(),
};
const origin = "https://review.example.test";
const protocolId = extracts[0].extractId;
const url = origin + "/api/protocol-review?id=" + encodeURIComponent(protocolId);
const headers = { "Content-Type": "application/json", Origin: origin, Cookie: "__Host-paed-review=" + token };
const save = {
  protocolId,
  expectedRevision: 1,
  action: "SAVE",
  changes: { protocolName: "Research test only" },
};
const request = (body: unknown, extra = {}) =>
  new NextRequest(url, { method: "POST", headers: { ...headers, ...extra }, body: JSON.stringify(body) });
test("unknown, ambiguous, expired and unsanctioned sessions are denied", () => {
  for (const registry of [
    null,
    [],
    [record, record],
    [{ ...record, expiresAt: new Date(0).toISOString() }],
    [{ ...record, role: "APPROVER" }],
    [{ ...record, role: "ADMIN" }],
    [{ ...record, subject: " " }],
  ]) {
    assert.throws(() => identify(token, registry), /session/);
  }
  assert.throws(() => identify("typed-identifier", [record]), /session/);
  assert.deepEqual(identify(token, [record]), { subject: record.subject, role: "AUTHOR" });
});

test("HTTP route denies browser identity and cross-origin writes; server sessions are revocable", async (t) => {
  const env = { ...process.env };
  const dir = mkdtempSync(join(tmpdir(), "m91-test-"));
  t.after(() => {
    process.env = env;
    rmSync(dir, { force: true, recursive: true });
  });
  delete process.env.PAED_REVIEW_DIR;
  assert.equal((await GET(new NextRequest(url, { headers }))).status, 401);
  assert.equal((await POST(request(save))).status, 401);
  process.env.PAED_REVIEW_ORIGIN = origin;
  process.env.PAED_REVIEW_DIR = dir;
  const path = join(dir, "sessions.json");
  const db = new ReviewStore(join(dir, "review.sqlite"));
  importRegistry(db);
  db.close();
  writeFileSync(path, JSON.stringify([record]));
  const forged = {
    "X-Reviewer-Id": "reviewer",
    "X-Role": "APPROVER",
    Cookie: "subject=test; qualified=true",
  };
  assert.equal((await POST(request(save, forged))).status, 401);
  assert.equal((await POST(request(save, { Origin: "https://elsewhere.example.test" }))).status, 403);
  assert.equal((await POST(request({ ...save, reviewerIdentifier: "other" }))).status, 400);
  assert.equal((await POST(request({ ...save, activationAuthorized: true }))).status, 400);
  const response = await POST(request(save));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).event.actor, record.subject);
  assert.equal((await POST(request(save))).status, 409);
  const history = await GET(new NextRequest(url, { headers }));
  assert.match(history.headers.get("cache-control")!, /no-store/);
  const body = await history.json();
  assert.equal(Object.keys(body.statuses).length, 38);
  assert.equal(body.statuses[protocolId], "DRAFT");
  assert.equal(body.events.length, 2);
  assert.equal(body.events[1].draft.doseValue, null);
  assert.equal(body.actor.role, "AUTHOR");
  assert.equal(body.actor.digest, undefined);
  writeFileSync(path, "[]");
  assert.equal((await GET(new NextRequest(url, { headers }))).status, 401);
  assert.equal((await POST(request({ ...save, expectedRevision: 2 }))).status, 401);
});
