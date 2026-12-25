import type { MedicationRecord } from "../medication/types";
import type { ClinicalSource, ProtocolDraft, ProtocolReview, CalculationReadyProtocol } from "./types";

// Engineering sessions have no clinical authority. This registry stays empty.
// No request, local form, PDF or test fixture can populate this registry.
// A future server integration must verify credentials, scope, revocation and
// signed snapshots outside the browser, not simply load user-entered records.
// Times are UTC epoch milliseconds. A finite end is mandatory; withdrawal
// and revocation invalidate the record immediately, even if expiry is later.
export type ReleaseWindow = {
  protocolId: string;
  version: string;
  effectiveAt: number;
  expiresAt: number;
  withdrawnAt: number | null;
  revokedAt: number | null;
};

// Necessary time/scope condition only, NOT an authority check. Only records
// from the private registry below may be consulted for an actual release.
export function withinReleaseWindow(
  window: ReleaseWindow | null | undefined,
  id: string,
  version: string,
  now: number,
) {
  return Boolean(
    window &&
      id &&
      version &&
      window.protocolId === id &&
      window.version === version &&
      window.withdrawnAt === null &&
      window.revokedAt === null &&
      Number.isSafeInteger(window.effectiveAt) &&
      Number.isSafeInteger(window.expiresAt) &&
      Number.isSafeInteger(now) &&
      window.effectiveAt <= now &&
      now < window.expiresAt,
  );
}

type Attestation = {
  submission: ProtocolDraft;
  review: ProtocolReview;
  approved: ProtocolDraft;
  medication: MedicationRecord;
  sources: readonly ClinicalSource[];
  released: CalculationReadyProtocol | null;
  releaseWindow: ReleaseWindow | null;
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

function isCurrent(record: Attestation, now: number) {
  const ready = record.released;
  return (
    !!ready &&
    record.approved.lifecycleStatus === "APPROVED" &&
    ready.lifecycleStatus === "ACTIVE" &&
    ready.verificationStatus === "VERIFIED" &&
    ready.protocolId === record.approved.protocolId &&
    ready.protocolVersion === record.approved.version &&
    ready.medicationId === record.medication.id &&
    ready.medicationId === record.approved.medicationId &&
    matches(ready.sourceIds, record.approved.sourceIds) &&
    withinReleaseWindow(record.releaseWindow, ready.protocolId, ready.protocolVersion, now)
  );
}

export function releasedVersion(
  draft: ProtocolDraft,
  sources: readonly ClinicalSource[],
  medication: MedicationRecord | null | undefined,
) {
  if (!medication) return null;
  const record = approvedVersion(draft, sources, medication);
  return record && isCurrent(record, Date.now()) ? record.released : null;
}

export function currentReleaseExpiry(protocol: unknown): number | null {
  const now = Date.now();
  const matching = attestations.filter(
    (record) => isCurrent(record, now) && matches(record.released, protocol),
  );
  return matching.length === 1 ? matching[0].releaseWindow?.expiresAt ?? null : null;
}

export function releasedProtocols(): readonly CalculationReadyProtocol[] {
  const now = Date.now();
  return attestations.flatMap((record) =>
    isCurrent(record, now) && record.released ? [structuredClone(record.released)] : [],
  );
}
