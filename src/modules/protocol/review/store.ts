import { DatabaseSync } from "node:sqlite";
import type { Extract } from "@/data/card-extracts";
import type { ClinicalSource, ProtocolDraft } from "../types";
import { commandSchema, type Principal, type Command } from "./commands";
import { ReviewError, transition } from "./transitions";

// Trusted server-side registry input only, not an HTTP command.
export type Observation = { extraction: Extract; source: ClinicalSource; shell: ProtocolDraft };
export type Revision = {
  revision: number;
  action: "SOURCE_EXTRACTED" | Command["action"];
  actor: string;
  role: Principal["role"] | "REGISTRY";
  at: string;
  draft: ProtocolDraft;
};
type History = { source: ClinicalSource; extraction: Extract; events: Revision[] };
const schema = `
CREATE TABLE IF NOT EXISTS observations (
  id TEXT NOT NULL, edition TEXT NOT NULL, digest TEXT NOT NULL,
  evidence TEXT NOT NULL, PRIMARY KEY (id, edition, digest)
) STRICT;
CREATE TABLE IF NOT EXISTS revisions (
  id TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision > 0),
  edition TEXT NOT NULL, digest TEXT NOT NULL,
  event TEXT NOT NULL CHECK(json_valid(event)),
  PRIMARY KEY(id, revision),
  FOREIGN KEY(id, edition, digest) REFERENCES observations(id, edition, digest)
) STRICT;
-- No approval or release writer in M9.1. Never consulted for authorisation.
CREATE TABLE IF NOT EXISTS release_events (
  id TEXT NOT NULL, revision INTEGER NOT NULL, sequence INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('ACTIVATED','EXPIRED','WITHDRAWN','REVOKED')),
  authority TEXT NOT NULL, at TEXT NOT NULL, approval_reference TEXT NOT NULL,
  exact_snapshot TEXT NOT NULL, expires_at TEXT NOT NULL, reason TEXT NOT NULL,
  PRIMARY KEY(id,revision,sequence), FOREIGN KEY(id,revision) REFERENCES revisions(id,revision)
) STRICT;
`;

export class ReviewStore {
  private readonly db: DatabaseSync;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;");
    this.db.exec(schema);
    for (const table of ["observations", "revisions", "release_events"]) {
      for (const operation of ["UPDATE", "DELETE"])
        this.db.exec(
          "CREATE TRIGGER IF NOT EXISTS no_" +
            operation +
            "_" +
            table +
            " BEFORE " +
            operation +
            " ON " +
            table +
            " BEGIN SELECT RAISE(ABORT,'append only'); END;",
        );
    }
  }
  close() {
    this.db.close();
  }
  private transaction<T>(run: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const value = run();
      this.db.exec("COMMIT");
      return value;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  private append(event: Revision) {
    const { draft } = event;
    this.db
      .prepare("INSERT INTO revisions VALUES (?,?,?,?,?)")
      .run(
        draft.protocolId,
        event.revision,
        draft.sourceVersion,
        draft.extraction!.documentSha256,
        JSON.stringify(event),
      );
  }
  // Preserve the exact evidence, even across a code upgrade. Never silently
  // rebind an existing ID to a corrected transcription or a new edition.
  importObservation({ extraction, source, shell }: Observation) {
    const id = extraction.extractId;
    const digest = shell.extraction?.documentSha256;
    if (
      !digest ||
      !/^[a-f0-9]{64}$/.test(digest) ||
      !source.notes?.includes(digest) ||
      extraction.status !== "SOURCE_EXTRACTED" ||
      id !== source.sourceId ||
      id !== shell.protocolId ||
      id !== shell.extraction?.extractId ||
      shell.medicationId !== extraction.medicationId ||
      shell.sourceIds.length !== 1 ||
      shell.sourceIds[0] !== id ||
      !shell.sourceVersion ||
      shell.sourceVersion !== source.publicationVersion ||
      shell.sourceAccessDate !== source.accessDate ||
      !source.relevantSection ||
      !source.pageNumber ||
      shell.lifecycleStatus !== "SOURCE_PENDING" ||
      shell.reviews.length ||
      shell.approvedBy ||
      shell.submittedBy
    )
      throw new ReviewError(422, "Evidence does not match its source shell.");
    const evidence = JSON.stringify({ extraction, source });
    this.transaction(() => {
      const prior = this.db.prepare("SELECT * FROM observations WHERE id=?").get(id);
      if (prior) {
        if (prior.edition !== shell.sourceVersion || prior.digest !== digest || prior.evidence !== evidence)
          throw new ReviewError(409, "Evidence changed. Import under a new registry identifier.");
        return;
      }
      this.db
        .prepare("INSERT INTO observations VALUES (?,?,?,?)")
        .run(id, shell.sourceVersion, digest, evidence);
      this.append({
        revision: 1,
        action: "SOURCE_EXTRACTED",
        actor: "registry",
        role: "REGISTRY",
        at: new Date().toISOString(),
        draft: shell,
      });
    });
  }
  statuses(): Record<string, ProtocolDraft["lifecycleStatus"]> {
    const rows = this.db
      .prepare(
        `SELECT id, json_extract(event,'$.draft.lifecycleStatus') AS status
       FROM revisions JOIN (SELECT id, MAX(revision) AS revision FROM revisions GROUP BY id)
       USING(id,revision)`,
      )
      .all();
    return Object.fromEntries(
      rows.map((row) => [String(row.id), row.status as ProtocolDraft["lifecycleStatus"]]),
    );
  }

  history(id: string): History {
    const rows = this.db
      .prepare(
        `SELECT event, evidence FROM revisions JOIN observations USING(id,edition,digest)
      WHERE id=? ORDER BY revision`,
      )
      .all(id);
    if (!rows.length) throw new ReviewError(404, "Unknown source-linked draft.");
    return {
      ...JSON.parse(String(rows[0].evidence)),
      events: rows.map((row) => JSON.parse(String(row.event))),
    };
  }
  execute(principal: Principal, raw: unknown): Revision {
    const parsed = commandSchema.safeParse(raw);
    if (!parsed.success) throw new ReviewError(400, "Invalid review command or non-editable field.");
    const command = parsed.data;
    return this.transaction(() => {
      const { events, source } = this.history(command.protocolId);
      const latest = events[events.length - 1];
      if (command.expectedRevision !== latest.revision)
        throw new ReviewError(409, "Version changed. Reload history before continuing.");
      const at = new Date().toISOString();
      const contributors = events.filter((event) => event.role === "AUTHOR").map((event) => event.actor);
      const draft = transition(
        latest.draft,
        command,
        principal,
        [source],
        at,
        latest.revision + 1,
        contributors,
      );
      const event: Revision = {
        draft,
        revision: latest.revision + 1,
        action: command.action,
        actor: principal.subject,
        role: principal.role,
        at,
      };
      this.append(event);
      return event;
    });
  }
}
