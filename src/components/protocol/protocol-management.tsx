"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, LockKeyhole, Save, Send, ShieldAlert } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { clinicalSources } from "@/data/protocol-sources";
import { protocolTemplates, sourceDrafts } from "@/data/protocol-templates";
import type { ProtocolDraft, ProtocolLifecycleStatus, ClinicalSource } from "@/modules/protocol/types";
import type { Principal, Command } from "@/modules/protocol/review/commands";
import type { Revision } from "@/modules/protocol/review/store";
import { validateProtocolStructure } from "@/modules/protocol/validation";

const statusLabels: readonly ProtocolLifecycleStatus[] = [
  "DRAFT",
  "SOURCE_PENDING",
  "UNDER_CLINICAL_REVIEW",
  "REVISION_REQUIRED",
  "APPROVED",
  "ACTIVE",
  "REJECTED",
  "ARCHIVED",
];

const initial = [...sourceDrafts, ...protocolTemplates];
type ReviewSession = {
  actor: Principal;
  source: ClinicalSource;
  events: Revision[];
  statuses: Record<string, ProtocolLifecycleStatus>;
};
export function ProtocolManagement() {
  const opened = useRef(false);
  const [selectedId, setSelectedId] = useState(initial[0]?.protocolId ?? "");
  const [history, setHistory] = useState<ReviewSession | null>(null);
  const [readOnly, setReadOnly] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>("");
  const [edited, setEdited] = useState<ProtocolDraft | null>(null);
  const [comments, setComments] = useState("");
  const selectedTemplate = initial.find((item) => item.protocolId === selectedId);
  useEffect(() => {
    // A link may identify a local draft, not supply any fields or authority.
    function openDraft() {
      const id = window.location.hash.slice(1);
      if (
        !busy &&
        sourceDrafts.some((item) => item.protocolId === id) &&
        ((!edited && !comments) || window.confirm("Discard unsaved changes?"))
      )
        setSelectedId(id);
    }
    if (!opened.current) {
      openDraft();
      opened.current = true;
    }
    window.addEventListener("hashchange", openDraft);
    return () => window.removeEventListener("hashchange", openDraft);
  }, [edited, busy, comments]);
  useEffect(() => {
    setHistory(null);
    setEdited(null);
    setComments("");
    setNotice("");
    if (!selectedTemplate?.extraction) {
      setReadOnly("Blank research template. Select a source-linked draft to open the review history.");
      return;
    }
    const controller = new AbortController();
    setReadOnly("Loading review history…");
    fetch("/api/protocol-review?id=" + encodeURIComponent(selectedId), {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setReadOnly(data.message);
          return;
        }
        setHistory(data);
        setReadOnly("");
      })
      .catch(() => {
        if (!controller.signal.aborted) setReadOnly("Review service unavailable. Registry is read-only.");
      });
    return () => controller.abort();
  }, [selectedId, selectedTemplate, refresh]);
  const latest = history?.events.at(-1);
  const session = latest?.draft.protocolId === selectedId ? history : null;
  const saved = session ? latest?.draft : selectedTemplate;
  const selected = edited?.protocolId === selectedId ? edited : saved;
  const validation = selected
    ? validateProtocolStructure(selected, session ? [session.source] : clinicalSources)
    : null;
  const protocols = useMemo(
    () =>
      initial.map((p) =>
        p.protocolId === saved?.protocolId
          ? saved
          : { ...p, lifecycleStatus: session?.statuses[p.protocolId] ?? p.lifecycleStatus },
      ),
    [saved, session],
  );
  const counts = useMemo(
    () =>
      Object.fromEntries(
        statusLabels.map((status) => [
          status,
          protocols.filter((protocol) => protocol.lifecycleStatus === status).length,
        ]),
      ),
    [protocols],
  );

  const editable = Boolean(
    !busy &&
      session?.actor.role === "AUTHOR" &&
      selected &&
      ["DRAFT", "SOURCE_PENDING", "REVISION_REQUIRED"].includes(selected.lifecycleStatus),
  );
  const reviewable = Boolean(
    !busy &&
      session?.actor.role === "REVIEWER" &&
      saved?.lifecycleStatus === "UNDER_CLINICAL_REVIEW" &&
      !session.events.some((event) => event.role === "AUTHOR" && event.actor === session.actor.subject),
  );

  function changeSelection(id: string) {
    if (!busy && ((!edited && !comments) || window.confirm("Discard unsaved changes?"))) setSelectedId(id);
  }

  async function send(action: Command["action"]) {
    if (!session || !latest || !selected || busy) return;
    const scope = { action, protocolId: selectedId, expectedRevision: latest.revision };
    const payload =
      action === "SAVE"
        ? {
            ...scope,
            changes: {
              protocolName: selected.protocolName,
              indication: selected.indication,
              indicationDescription: selected.indicationDescription,
            },
          }
        : action === "SUBMIT"
          ? scope
          : { ...scope, comments };
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/protocol-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401 || response.status === 403 || response.status === 409) {
          setHistory(null);
          setReadOnly(data.message);
        }
        setNotice(data.message);
        return;
      }
      setHistory({
        ...session,
        statuses: { ...session.statuses, [selectedId]: data.event.draft.lifecycleStatus },
        events: [...session.events, data.event],
      });
      setEdited(null);
      setComments("");
      setNotice("Recorded revision " + data.event.revision + ".");
    } catch {
      setHistory(null);
      setReadOnly("Save status unknown. Reload history before retrying.");
    } finally {
      setBusy(false);
    }
  }

  if (!selected) return <EmptyProtocolState />;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="flex items-center gap-2">
            <Badge>Protocol review · Test data</Badge>
            <span className="text-xs font-medium text-slate-400">{protocols.length} registry entries</span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Clinical protocol management
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
            Review source-linked drafts using test data only. No clinical approvals or releases are available.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <LockKeyhole className="h-4 w-4 text-amber-600" />
          Activation disabled
        </div>
      </header>
      <Alert className="border-amber-200 bg-amber-50">
        <div className="flex gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="text-sm font-bold text-amber-900">No clinically approved protocols are supplied</p>
            <p className="mt-1 text-sm leading-5 text-amber-800">
              The card has not passed source assessment. Its observations cannot be submitted as clinical
              guidance.
            </p>
          </div>
        </div>
      </Alert>
      <DashboardCounts counts={counts} />
      <div className="grid gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
        <Registry protocols={protocols} selectedId={selected.protocolId} onSelect={changeSelection} />
        <div className="space-y-5">
          <div
            className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600"
            role="status"
          >
            <span>
              {session
                ? session.actor.subject + " · " + session.actor.role + " · revision " + latest?.revision
                : readOnly}
            </span>
            {selected.extraction && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if ((!edited && !comments) || window.confirm("Discard unsaved changes and reload?"))
                    setRefresh((n) => n + 1);
                }}
              >
                Reload history
              </Button>
            )}
          </div>
          {notice && <Alert role="status">{notice}</Alert>}
          {session && (
            <p className="text-xs text-slate-600">
              {session.source.publicationVersion} · Page {session.source.pageNumber} ·{" "}
              {session.source.relevantSection} · {session.source.quality.replaceAll("_", " ")}
            </p>
          )}
          <Editor
            protocol={selected}
            validation={validation}
            editable={editable}
            dirty={!!edited}
            canSubmit={
              editable &&
              !edited &&
              saved?.lifecycleStatus === "DRAFT" &&
              session?.actor.subject === saved.createdBy &&
              session?.source.quality === "ACCEPTABLE" &&
              !validation?.issues.length
            }
            onChange={(patch) => setEdited({ ...selected, ...patch })}
            onSave={() => send("SAVE")}
            onSubmit={() => send("SUBMIT")}
          />
          {selected.lifecycleStatus === "UNDER_CLINICAL_REVIEW" && (
            <Card>
              <CardHeader>
                <CardTitle>Independent review</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {reviewable ? (
                  <>
                    <Field label="Reason for revision or rejection">
                      <textarea
                        value={comments}
                        className="min-h-20 w-full rounded-md border p-3 text-sm"
                        onChange={(e) => setComments(e.target.value)}
                      />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        disabled={!comments.trim()}
                        onClick={() => send("REQUEST_REVISION")}
                      >
                        Request revision
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!comments.trim()}
                        onClick={() => send("REJECT")}
                      >
                        Reject
                      </Button>
                    </div>
                  </>
                ) : (
                  <p>An independent reviewer session is required.</p>
                )}
              </CardContent>
            </Card>
          )}
          <VersionPanel protocol={selected} events={session?.events ?? []} />
        </div>
      </div>
    </div>
  );
}
function DashboardCounts({ counts }: { counts: Record<string, number> }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
      {statusLabels.map((status) => (
        <Card key={status} className="p-3">
          <p className="text-lg font-bold text-slate-950">{counts[status] ?? 0}</p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
            {status.replaceAll("_", " ")}
          </p>
        </Card>
      ))}
    </div>
  );
}
function Registry({
  protocols,
  selectedId,
  onSelect,
}: {
  protocols: ProtocolDraft[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle>Protocol registry</CardTitle>
        <p className="text-sm text-slate-500">Local draft records</p>
      </CardHeader>
      <CardContent className="max-h-[50vh] space-y-2 overflow-y-auto lg:max-h-[72vh]">
        {protocols.map((protocol) => (
          <button
            key={protocol.protocolId}
            aria-pressed={selectedId === protocol.protocolId}
            type="button"
            onClick={() => onSelect(protocol.protocolId)}
            className={`w-full rounded-md border p-3 text-left ${protocol.protocolId === selectedId ? "border-blue-200 bg-blue-50" : "border-slate-100 hover:bg-slate-50"}`}
          >
            <p className="text-sm font-semibold text-slate-800">{protocol.medicationId}</p>
            <p className="mt-1 text-xs text-slate-500">{protocol.protocolName}</p>
            <Status status={protocol.lifecycleStatus} />
          </button>
        ))}
      </CardContent>
    </Card>
  );
}
function Editor({
  editable,
  dirty,
  canSubmit,
  protocol,
  validation,
  onChange,
  onSave,
  onSubmit,
}: {
  protocol: ProtocolDraft;
  editable: boolean;
  dirty: boolean;
  canSubmit: boolean;
  validation: ReturnType<typeof validateProtocolStructure> | null;
  onChange: (patch: Partial<ProtocolDraft>) => void;
  onSave: () => void;
  onSubmit: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle>Protocol editor</CardTitle>
            <p className="text-sm text-slate-500">
              Technical completeness is separate from clinical approval.
            </p>
          </div>
          <Status status={protocol.lifecycleStatus} />
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <fieldset disabled={!editable} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Protocol name">
              <Input
                value={protocol.protocolName}
                onChange={(event) => onChange({ protocolName: event.target.value })}
              />
            </Field>
            <Field label="Version">
              <Input value={protocol.version} disabled />
            </Field>
            <Field label="Medication id">
              <Input value={protocol.medicationId} disabled />
            </Field>
            <Field label="Indication">
              <Input
                value={protocol.indication}
                onChange={(event) => onChange({ indication: event.target.value })}
                placeholder="Required; no indication is pre-filled"
              />
            </Field>
            <Field label="Author">
              <Input value={protocol.createdBy} disabled />
            </Field>
            <Field label="Source IDs">
              <Input value={protocol.sourceIds.join(", ")} disabled />
            </Field>
          </div>
          <Field label="Indication description">
            <textarea
              value={protocol.indicationDescription}
              onChange={(event) => onChange({ indicationDescription: event.target.value })}
              className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-slate-900"
              placeholder="Clinical description required for a complete protocol"
            />
          </Field>
        </fieldset>
        <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-500">
          <FileText className="mr-2 inline h-4 w-4" />
          Dose values, frequencies, age/weight boundaries, routes, formulations, concentrations, duration,
          contraindications and interactions remain intentionally empty until sourced clinical content is
          entered and reviewed.
        </div>
        {validation && validation.issues.length > 0 && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3">
            <p className="text-sm font-semibold text-red-900">Structural validation: invalid</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-800">
              {validation.issues.map((issue) => (
                <li key={issue.code + issue.message}>{issue.message}</li>
              ))}
            </ul>
          </div>
        )}
        {validation && validation.issues.length === 0 && (
          <p className="text-xs font-semibold text-emerald-700">
            Structural validation passed; this does not establish clinical correctness.
          </p>
        )}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" disabled={!editable || !dirty} onClick={onSave}>
            <Save className="h-4 w-4" />
            Save draft
          </Button>
          <Button type="button" disabled={!canSubmit} onClick={onSubmit}>
            <Send className="h-4 w-4" />
            Submit for clinical review
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
function VersionPanel({ protocol, events }: { protocol: ProtocolDraft; events: Revision[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Traceability</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-600">
        {protocol.extraction && (
          <a
            className="block break-all text-sm text-primary underline"
            href={"/references#" + protocol.extraction.extractId}
          >
            Source extracted · {protocol.extraction.extractId}
          </a>
        )}
        <p>
          Protocol id: <span className="font-semibold text-slate-800">{protocol.protocolId}</span>
        </p>
        <p>
          Previous version:{" "}
          <span className="font-semibold text-slate-800">{protocol.previousVersionId ?? "None"}</span>
        </p>
        {events.length > 0 && (
          <ol className="space-y-3">
            {events
              .slice()
              .reverse()
              .map((event) => (
                <li key={event.revision} className="rounded-md border p-3">
                  <p className="font-semibold">
                    Revision {event.revision} · {event.action.replaceAll("_", " ")}
                  </p>
                  <p className="break-words text-xs">
                    {event.actor} · {event.role} · <time dateTime={event.at}>{event.at}</time>
                  </p>
                  {event.draft.reviewComments && (
                    <p className="mt-2 whitespace-pre-wrap">{event.draft.reviewComments}</p>
                  )}
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer">View snapshot · {event.draft.sourceVersion}</summary>
                    <pre className="mt-2 whitespace-pre-wrap break-all">
                      {JSON.stringify(event.draft, null, 2)}
                    </pre>
                  </details>
                </li>
              ))}
          </ol>
        )}
        <p>
          Sources: <span className="font-semibold text-slate-800">{protocol.sourceIds.length} linked</span>
        </p>
      </CardContent>
    </Card>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-slate-800">{label}</span>
      {children}
    </label>
  );
}
function Status({ status }: { status: ProtocolLifecycleStatus }) {
  return (
    <span className="mt-2 inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
      {status.replaceAll("_", " ")}
    </span>
  );
}
function EmptyProtocolState() {
  return (
    <Card>
      <CardContent className="p-8 text-center text-sm text-slate-500">
        No protocol templates are available.
      </CardContent>
    </Card>
  );
}
