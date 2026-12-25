import { randomUUID } from "node:crypto";
import type { ClinicalSource, ProtocolDraft } from "../types";
import { submitProtocol, recordReview, createNewProtocolVersion } from "../workflow";
import { contentSchema, type Command, type Principal } from "./commands";

export class ReviewError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function transition(
  draft: ProtocolDraft,
  command: Command,
  actor: Principal,
  sources: readonly ClinicalSource[],
  timestamp: string,
  nextRevision: number,
  contributors: readonly string[],
): ProtocolDraft {
  const authoring = command.action === "SAVE" || command.action === "SUBMIT";
  if (!actor.subject.trim() || actor.role !== (authoring ? "AUTHOR" : "REVIEWER"))
    throw new ReviewError(403, "This operation is not permitted for your account.");
  if (!authoring && [draft.createdBy, draft.submittedBy, ...contributors].includes(actor.subject))
    throw new ReviewError(403, "A contributor cannot review this protocol.");
  if (command.action === "SAVE") {
    if (!["SOURCE_PENDING", "DRAFT", "REVISION_REQUIRED"].includes(draft.lifecycleStatus))
      throw new ReviewError(409, "Submitted and terminal versions are locked.");
    if (!Object.keys(command.changes).length) throw new ReviewError(400, "No changes supplied.");
    // Stable protocol ID; the server revision is the unique content version.
    const next = createNewProtocolVersion(draft, String(nextRevision));
    return {
      ...next,
      ...command.changes,
      protocolId: draft.protocolId,
      previousVersionId: draft.protocolId + "@" + draft.version,
      createdBy: actor.subject,
    };
  }
  if (command.action === "SUBMIT") {
    if (draft.lifecycleStatus !== "DRAFT" || !draft.createdBy || draft.createdBy !== actor.subject)
      throw new ReviewError(409, "Save your own draft revision before submitting.");
    const source = sources[0];
    if (
      !source ||
      !(source.publicationVersion || source.publicationDate) ||
      !(source.pageNumber || source.relevantSection) ||
      !draft.maximumDailyDose ||
      !draft.maximumSingleDose ||
      !draft.duration.trim() ||
      !draft.administrationInstructions.trim() ||
      !draft.requiredClinicalChecks.length ||
      !contentSchema.safeParse(
        Object.fromEntries(
          Object.keys(contentSchema.shape).map((key) => [key, draft[key as keyof ProtocolDraft]]),
        ),
      ).success
    )
      throw new ReviewError(
        422,
        "Missing source version, location, limits, instructions, duration, checks or structured fields.",
      );
    const result = submitProtocol(draft, sources, actor.subject);
    if (result.issues.length || !result.protocol)
      throw new ReviewError(422, result.issues.map((issue) => issue.message).join(" "));
    return result.protocol;
  }
  const result = recordReview(
    draft,
    {
      reviewId: randomUUID(),
      reviewerIdentifier: actor.subject,
      reviewerRole: actor.role,
      reviewTimestamp: timestamp,
      protocolVersion: draft.version,
      // The snapshot pins the evidence for this decision. A return or
      // rejection does not attest that anyone examined the original document.
      sourceMaterialReviewed: [],
      decision: command.action,
      comments: command.comments,
      revisionRequests: command.action === "REQUEST_REVISION" ? [command.comments] : [],
    },
    sources,
  );
  if (result.issues.length || !result.protocol) throw new ReviewError(409, result.message);
  return result.protocol;
}
