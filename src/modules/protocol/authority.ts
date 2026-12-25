import type { MedicationRecord } from "../medication/types";
import type { ClinicalSource, ProtocolDraft, ProtocolReview, CalculationReadyProtocol } from "./types";

// This client-only build has no authenticated clinical identity provider.
// No request, local form, PDF or test fixture can populate this registry.
// A future server integration must verify credentials, scope, revocation and
// signed snapshots outside the browser, not simply load user-entered records.
type Attestation = {
  submission: ProtocolDraft;
  review: ProtocolReview;
  approved: ProtocolDraft;
  medication: MedicationRecord;
  sources: readonly ClinicalSource[];
  released: CalculationReadyProtocol | null;
};
const attestations: readonly Attestation[] = Object.freeze([]);
const matches = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

export function qualifiedReview(
  draft: ProtocolDraft,
  review: ProtocolReview,
  sources: readonly ClinicalSource[],
) {
  return attestations.some(
    (record) =>
      matches(record.submission, draft) && matches(record.review, review) && matches(record.sources, sources),
  );
}

export function approvedVersion(
  draft: ProtocolDraft,
  sources: readonly ClinicalSource[],
  medication?: MedicationRecord | null,
) {
  return attestations.find(
    (record) =>
      matches(record.approved, draft) &&
      matches(record.sources, sources) &&
      (medication === undefined || matches(record.medication, medication)),
  );
}

export function releasedProtocols(): readonly CalculationReadyProtocol[] {
  return attestations.flatMap((record) => (record.released ? [structuredClone(record.released)] : []));
}
