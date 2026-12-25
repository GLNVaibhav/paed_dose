"use client";

import { useEffect, useReducer, useRef } from "react";
import { currentReleaseExpiry } from "@/modules/protocol/authority";
import { AlertTriangle, CheckCircle2, FileText, LockKeyhole, Printer, ShieldAlert } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildResultsViewModel, canPrintResults } from "@/modules/results/presentation";
import type { ResultInput, ResultsViewModel } from "@/modules/results/types";

export function ResultsSummary({ input }: { input: ResultInput }) {
  const panel = useRef<HTMLDivElement>(null);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const model = buildResultsViewModel(input);
  const expiresAt = currentReleaseExpiry(input.protocol);
  useEffect(() => {
    if (!model.canPrint || expiresAt === null) return;
    const element = panel.current;
    function beforePrint() {
      // Native print shortcuts do not pass through the button.
      element?.toggleAttribute("data-print-current", canPrintResults(input));
    }
    function afterPrint() {
      element?.removeAttribute("data-print-current");
      refresh();
    }
    function check() {
      if (!canPrintResults(input)) refresh();
    }
    const timer = window.setInterval(check, 1000);
    window.addEventListener("focus", check);
    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
      element?.removeAttribute("data-print-current");
    };
  }, [input, model.canPrint, expiresAt]);
  return <div ref={panel} data-result-gate="" className="space-y-6"><header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="flex items-center gap-2"><Badge>Module 7 · Results</Badge><span className="text-xs font-medium text-slate-400">Traceable presentation</span></div><h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Calculation results</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Review the patient, medication, calculation, safety, and protocol information supplied by the earlier modules.</p></div><PrintButton model={model} input={input} /></header><ResultGate model={model} /><div className="grid gap-5 lg:grid-cols-2"><PatientSection model={model} /><MedicationSection model={model} /></div><div className="grid gap-5 lg:grid-cols-2"><CalculationSection model={model} /><SafetySection model={model} /></div><ProtocolSection model={model} />{model.canPrint && <PrescriptionSummary model={model} />}</div>;
}

function ResultGate({ model }: { model: ResultsViewModel }) { const blocked = model.blockingReasons.length > 0; return <Alert className={blocked ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"}><div className="flex gap-3">{blocked ? <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-red-600" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />}<div><p className={`text-sm font-bold ${blocked ? "text-red-900" : "text-emerald-900"}`}>{blocked ? "Results blocked" : "Results ready for review"}</p><p className={`mt-1 text-sm leading-5 ${blocked ? "text-red-800" : "text-emerald-800"}`}>{blocked ? "No actionable result or prescription summary can be generated because required calculation, safety, medication, protocol, or source gates are incomplete." : "The displayed values are traceable to the supplied calculation and safety evaluation. This is not a prescription or substitute for clinical judgment."}</p>{blocked && <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-800">{model.blockingReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}</div></div></Alert>; }
function PatientSection({ model }: { model: ResultsViewModel }) { return <InfoCard title="Patient information"><Row label="Patient reference" value={model.patient.reference ?? "Unavailable"} /><Row label="Age" value={model.patient.age} /><Row label="Weight" value={model.patient.weight ?? "Unavailable"} /><Row label="Height" value={model.patient.height ?? "Not supplied"} /></InfoCard>; }
function MedicationSection({ model }: { model: ResultsViewModel }) { return <InfoCard title="Medication information"><Row label="Generic name" value={model.medication.genericName ?? "Unavailable"} /><Row label="Brand names" value={model.medication.brandNames} /><Row label="Verification" value={model.medication.verificationStatus ?? "Not evaluated"} /><Row label="Formulation" value={model.medication.formulation ?? "Unavailable"} /><Row label="Route" value={model.medication.route ?? "Unavailable"} /><Row label="Sources" value={model.medication.sources.length ? model.medication.sources.join(", ") : "Unavailable"} /></InfoCard>; }
function CalculationSection({ model }: { model: ResultsViewModel }) { return <InfoCard title="Calculation result"><Row label="Status" value={model.calculation.status} /><Row label="Dose" value={model.calculation.dose ?? "Unavailable"} /><Row label="Daily dose" value={model.calculation.dailyDose ?? "Unavailable"} /><Row label="Administration quantity" value={model.calculation.administrationQuantity ?? "Unavailable"} /><Row label="Route" value={model.calculation.route ?? "Unavailable"} /><Row label="Frequency" value={model.calculation.frequency ?? "Unavailable"} /><Row label="Timestamp" value={model.calculation.timestamp ?? "Unavailable"} /></InfoCard>; }
function SafetySection({ model }: { model: ResultsViewModel }) { const tone = model.safety.status === "BLOCKED" ? "border-red-200 bg-red-50" : model.safety.status === "WARNING" ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-white"; return <Card className={tone}><CardHeader><CardTitle className="flex items-center gap-2"><ShieldAlert className="h-4 w-4" />Clinical safety report · {model.safety.status}</CardTitle></CardHeader><CardContent className="space-y-4"><IssueList title="Blocking issues" issues={model.safety.blockingIssues} /><IssueList title="Warnings" issues={model.safety.warnings} /><IssueList title="Missing information" issues={model.safety.missingInformation} /><Row label="Evaluated rules" value={model.safety.evaluatedRuleIds.length ? model.safety.evaluatedRuleIds.join(", ") : "None"} /><Row label="Skipped unverified rules" value={model.safety.skippedUnverifiedRuleIds.length ? model.safety.skippedUnverifiedRuleIds.join(", ") : "None"} /></CardContent></Card>; }
function ProtocolSection({ model }: { model: ResultsViewModel }) { return <InfoCard title="Protocol traceability"><Row label="Protocol id" value={model.protocol.id ?? "Unavailable"} /><Row label="Version" value={model.protocol.version ?? "Unavailable"} /><Row label="Status" value={model.protocol.status ?? "Unavailable"} /><Row label="Indication" value={model.protocol.indication ?? "Unavailable"} /><Row label="Sources" value={model.protocol.sourceNames.length ? model.protocol.sourceNames.join(", ") : "Unavailable"} /><Row label="Reviewer" value={model.protocol.reviewer ?? "Unavailable"} /><Row label="Approval evidence" value={model.protocol.approvalEvidence ?? "Unavailable"} /><Row label="Activation" value={model.protocol.activationInformation ?? "Unavailable"} /></InfoCard>; }
function PrescriptionSummary({ model }: { model: ResultsViewModel }) { return <Card className="print-section"><CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-4 w-4" />Prescription-style summary for clinician review</CardTitle></CardHeader><CardContent><p className="mb-4 text-xs text-slate-500">This summary presents only supplied calculation values. It is not a prescription and does not replace qualified clinical judgment.</p><div className="grid gap-3 sm:grid-cols-2"><Row label="Patient" value={model.patient.reference ?? "Unavailable"} /><Row label="Medication" value={model.medication.genericName ?? "Unavailable"} /><Row label="Dose" value={model.calculation.dose ?? "Unavailable"} /><Row label="Quantity" value={model.calculation.administrationQuantity ?? "Unavailable"} /><Row label="Route" value={model.calculation.route ?? "Unavailable"} /><Row label="Frequency" value={model.calculation.frequency ?? "Unavailable"} /><Row label="Protocol" value={`${model.protocol.id ?? "Unavailable"} · ${model.protocol.version ?? "Unavailable"}`} /></div></CardContent></Card>; }
function PrintButton({ model, input }: { model: ResultsViewModel; input: ResultInput }) {
  return (
    <Button
      type="button"
      variant="outline"
      disabled={!model.canPrint}
      onClick={() => {
        if (canPrintResults(input)) window.print();
      }}
      title={model.canPrint ? "Print traceable results" : "Printing is disabled while results are blocked"}
    >
      <Printer className="h-4 w-4" />
      {model.canPrint ? "Print summary" : "Print unavailable"}
    </Button>
  );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) { return <Card><CardHeader><CardTitle>{title}</CardTitle></CardHeader><CardContent className="divide-y divide-slate-100">{children}</CardContent></Card>; }
function Row({ label, value }: { label: string; value: string }) { return <div className="flex items-start gap-3 py-2.5 text-sm"><span className="flex-1 text-slate-500">{label}</span><span className="max-w-[62%] text-right font-semibold text-slate-800">{value}</span></div>; }
function IssueList({ title, issues }: { title: string; issues: { message: string }[] }) { return <div><p className="text-xs font-bold uppercase tracking-wide text-slate-400">{title}</p>{issues.length ? <ul className="mt-2 space-y-1 text-sm text-slate-700">{issues.map((issue) => <li key={issue.message} className="flex gap-2"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />{issue.message}</li>)}</ul> : <p className="mt-1 text-sm text-slate-500">None</p>}</div>; }
