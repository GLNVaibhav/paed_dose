import type { ClinicalSource } from "@/modules/protocol/types";
import { extracts } from "./card-extracts";
import { cardDocument } from "./card-document";

// A locator is not an endorsement. Page-specific, unassessed references must
// fail source validation until independently reconciled with primary sources.
export const clinicalSources: readonly ClinicalSource[] = extracts.map(entry => ({
  sourceId: entry.extractId,
  sourceName: cardDocument.title,
  issuingOrganisation: cardDocument.author,
  sourceType: "QUICK_REFERENCE",
  publicationTitle: cardDocument.title,
  publicationVersion: cardDocument.edition,
  relevantSection: entry.row + " · Case " + entry.caseNumber,
  pageNumber: String(entry.page),
  accessDate: "2026-12-25",
  notes: "SHA-256: " + cardDocument.sha256,
  quality: "NOT_ASSESSED",
}));
