"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  LockKeyhole,
  Save,
  Send,
  ShieldAlert,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { clinicalSources } from "@/data/protocol-sources";
import { protocolTemplates, sourceDrafts } from "@/data/protocol-templates";
import { recordReview, submitProtocol } from "@/modules/protocol/workflow";
import type {
  ProtocolDraft,
  ProtocolLifecycleStatus,
  ProtocolReview,
  ReviewDecision,
} from "@/modules/protocol/types";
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

export function ProtocolManagement() {
  const [protocols, setProtocols] = useState<ProtocolDraft[]>(() =>
    [...protocolTemplates, ...sourceDrafts].map((protocol) => ({ ...protocol, reviews: [] })),
  );
  const [selectedId, setSelectedId] = useState(protocolTemplates[0]?.protocolId ?? "");
  const [notice, setNotice] = useState<{
    tone: "success" | "warning";
    message: string;
    issues: string[];
  } | null>(null);
  useEffect(() => {
    // A link may identify a local draft, not supply any fields or authority.
    function openDraft() {
      const id = window.location.hash.slice(1);
      if (sourceDrafts.some(item => item.protocolId === id)) setSelectedId(id);
    }
    openDraft();
    window.addEventListener("hashchange", openDraft);
    return () => window.removeEventListener("hashchange", openDraft);
  }, []);
  const selected = protocols.find((protocol) => protocol.protocolId === selectedId) ?? protocols[0];
  const validation = selected ? validateProtocolStructure(selected, clinicalSources) : null;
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

  function updateSelected(patch: Partial<ProtocolDraft>) {
    if (!["DRAFT", "REVISION_REQUIRED", "SOURCE_PENDING"].includes(selected.lifecycleStatus)) {
      setNotice({
        tone: "warning",
        message: "Submitted content is locked. Request a revision before editing.",
        issues: [],
      });
      return;
    }
    setProtocols((current) =>
      current.map((protocol) =>
        protocol.protocolId === selected.protocolId ? { ...protocol, ...patch } : protocol,
      ),
    );
    setNotice(null);
  }

  function saveDraft() {
    setNotice({ tone: "success", message: "Draft saved in local development session only.", issues: [] });
  }

  function submit() {
    const result = submitProtocol(selected, clinicalSources, selected.createdBy);
    if (result.protocol)
      setProtocols((current) =>
        current.map((protocol) =>
          protocol.protocolId === selected.protocolId ? (result.protocol as ProtocolDraft) : protocol,
        ),
      );
    setNotice({
      tone: result.issues.length ? "warning" : "success",
      message: result.message,
      issues: result.issues.map((issue) => issue.message),
    });
  }

  function review(decision: ReviewDecision) {
    const reviewRecord: ProtocolReview = {
      reviewId: `review-${Date.now()}`,
      reviewerIdentifier: selected.reviewedBy,
      reviewerRole: selected.reviewerRole,
      professionalQualification: selected.reviewerQualification,
      reviewTimestamp: new Date().toISOString(),
      protocolVersion: selected.version,
      sourceMaterialReviewed: selected.sourceIds,
      decision,
      comments: selected.reviewComments,
      revisionRequests: decision === "REQUEST_REVISION" ? [selected.reviewComments] : [],
      approvalEvidence: selected.approvalEvidence,
    };
    const result = recordReview(selected, reviewRecord, clinicalSources);
    if (result.protocol)
      setProtocols((current) =>
        current.map((protocol) =>
          protocol.protocolId === selected.protocolId ? (result.protocol as ProtocolDraft) : protocol,
        ),
      );
    setNotice({
      tone: result.issues.length ? "warning" : "success",
      message: result.message,
      issues: result.issues.map((issue) => issue.message),
    });
  }

  if (!selected) return <EmptyProtocolState />;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="flex items-center gap-2">
            <Badge>Module 6.5 · Development workflow</Badge>
            <span className="text-xs font-medium text-slate-400">{protocols.length} draft templates</span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Clinical protocol management
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
            Prepare and review traceable protocol drafts. This local interface is not a secure clinical
            authorization system and cannot activate a protocol.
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
              The five entries below are empty research templates only. No doses, frequencies, age limits,
              concentrations, brands, contraindications, interactions, sources, or approvals have been invented.
            </p>
          </div>
        </div>
      </Alert>
      <DashboardCounts counts={counts} />
      <div className="grid gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
        <Registry protocols={protocols} selectedId={selected.protocolId} onSelect={setSelectedId} />
        <div className="space-y-5">
          <Editor
            protocol={selected}
            validation={validation}
            onChange={updateSelected}
            onSave={saveDraft}
            onSubmit={submit}
          />
          <ReviewPanel protocol={selected} onChange={updateSelected} onReview={review} />
          <VersionPanel protocol={selected} />
        </div>
      </div>
      {notice && (
        <Alert
          className={
            notice.tone === "warning" ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"
          }
        >
          <div className="flex gap-3">
            {notice.tone === "warning" ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
            )}
            <div>
              <p className="text-sm font-semibold text-slate-900">{notice.message}</p>
              {notice.issues.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-800">
                  {notice.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Alert>
      )}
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
  protocol,
  validation,
  onChange,
  onSave,
  onSubmit,
}: {
  protocol: ProtocolDraft;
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
            <p className="text-sm text-slate-500">Technical completeness is separate from clinical approval.</p>
          </div>
          <Status status={protocol.lifecycleStatus} />
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Protocol name">
            <Input
              value={protocol.protocolName}
              onChange={(event) => onChange({ protocolName: event.target.value })}
            />
          </Field>
          <Field label="Version">
            <Input value={protocol.version} onChange={(event) => onChange({ version: event.target.value })} />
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
          <Field label="Created by">
            <Input
              value={protocol.createdBy}
              onChange={(event) => onChange({ createdBy: event.target.value })}
              placeholder="Development identifier"
            />
          </Field>
          <Field label="Source ids">
            <Input
              value={protocol.sourceIds.join(", ")}
              onChange={(event) =>
                onChange({
                  sourceIds: event.target.value
                    .split(",")
                    .map((value) => value.trim())
                    .filter(Boolean),
                })
              }
              placeholder="Must resolve to the source registry"
            />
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
                <li key={issue.code}>{issue.message}</li>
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
          <Button type="button" variant="outline" onClick={onSave}>
            <Save className="h-4 w-4" />
            Save draft
          </Button>
          <Button type="button" onClick={onSubmit}>
            <Send className="h-4 w-4" />
            Submit for clinical review
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
function ReviewPanel({
  protocol,
  onChange,
  onReview,
}: {
  protocol: ProtocolDraft;
  onChange: (patch: Partial<ProtocolDraft>) => void;
  onReview: (decision: ReviewDecision) => void;
}) {
  const reviewable =
    protocol.lifecycleStatus === "UNDER_CLINICAL_REVIEW" || protocol.lifecycleStatus === "REVISION_REQUIRED";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Development-only review interface</CardTitle>
        <p className="text-sm text-slate-500">No authentication or role-based access control is present.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Reviewer identifier">
            <Input
              value={protocol.reviewedBy}
              onChange={(event) => onChange({ reviewedBy: event.target.value })}
              placeholder="Development identifier"
              disabled={!reviewable}
            />
          </Field>
          <Field label="Reviewer role">
            <Input
              value={protocol.reviewerRole}
              onChange={(event) => onChange({ reviewerRole: event.target.value })}
              placeholder="Role required by the model"
              disabled={!reviewable}
            />
          </Field>
          <Field label="Reviewer qualification">
            <Input
              value={protocol.reviewerQualification}
              onChange={(event) => onChange({ reviewerQualification: event.target.value })}
              placeholder="Qualification details, if supplied"
              disabled={!reviewable}
            />
          </Field>
          <Field label="Reviewer comments">
            <Input
              value={protocol.reviewComments}
              onChange={(event) => onChange({ reviewComments: event.target.value })}
              placeholder="Required for a decision"
              disabled={!reviewable}
            />
          </Field>
          <Field label="Approval evidence">
            <Input
              value={protocol.approvalEvidence}
              onChange={(event) => onChange({ approvalEvidence: event.target.value })}
              placeholder="Documented evidence reference"
              disabled={!reviewable}
            />
          </Field>
        </div>
        <p className="text-xs leading-5 text-amber-700">
          Reviewer role, qualification, source material confirmation and approval evidence are required by the
          workflow model. This UI cannot securely establish them.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!reviewable}
            onClick={() => onReview("REQUEST_REVISION")}
          >
            Request revision
          </Button>
          <Button type="button" variant="outline" disabled={!reviewable} onClick={() => onReview("REJECT")}>
            Reject
          </Button>
          <Button type="button" disabled title="Authenticated qualified review required">
            Clinical approval locked
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
function VersionPanel({ protocol }: { protocol: ProtocolDraft }) {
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
        <p>
          Review history:{" "}
          <span className="font-semibold text-slate-800">{protocol.reviews.length} recorded decisions</span>
        </p>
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
