"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, RotateCcw, ShieldAlert } from "lucide-react";
import { MedicationCatalogue } from "@/components/medication/medication-catalogue";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getMedications, medications } from "@/data/medications";
import { evaluateClinicalSafety } from "@/modules/safety/engine";
import { type SafetyEvaluationResult } from "@/modules/safety/types";
import { clearMedicationSelection, selectFormulation, selectMedication, type MedicationSelection } from "@/modules/medication/selection";
import type { Medication, MedicationRecord } from "@/modules/medication/types";
import type { Patient } from "@/modules/patient/types";

const catalog = getMedications();

export function MedicationSelectionPanel({ patient }: { patient: Patient | null }) {
  const [selection, setSelection] = useState<MedicationSelection>(clearMedicationSelection());
  const [evaluation, setEvaluation] = useState<SafetyEvaluationResult | null>(null);
  const medication = useMemo(() => selection.selectedMedicationId ? catalog.find((item) => item.id === selection.selectedMedicationId) ?? null : null, [selection.selectedMedicationId]);
  const medicationRecord = useMemo(() => selection.selectedMedicationId ? medications.find((item) => item.id === selection.selectedMedicationId) ?? null : null, [selection.selectedMedicationId]);
  const formulation = medication?.formulations.find((item) => item.id === selection.selectedFormulationId) ?? null;

  useEffect(() => {
    if (medicationRecord) setEvaluation(evaluateSelection(medicationRecord, patient, medicationRecord.formulations.find((item) => item.id === selection.selectedFormulationId) ?? null));
  }, [medicationRecord, patient, selection.selectedFormulationId]);

  function handleSelect(nextMedication: Medication) {
    const record = medications.find((item) => item.id === nextMedication.id);
    if (!record) return;
    const nextSelection = selectMedication(record);
    setSelection(nextSelection);
    setEvaluation(evaluateSelection(record, patient, null));
  }

  function handleFormulationChange(formulationId: string) {
    if (!medication || !medicationRecord) return;
    const nextSelection = selectFormulation(selection, formulationId, medicationRecord);
    setSelection(nextSelection);
    setEvaluation(evaluateSelection(medicationRecord, patient, medicationRecord.formulations.find((item) => item.id === nextSelection.selectedFormulationId) ?? null));
  }

  function clearSelection() {
    setSelection(clearMedicationSelection());
    setEvaluation(null);
  }

  return <div className="space-y-5"><Card><CardHeader><div className="flex items-center justify-between gap-3"><div><CardTitle>Medication selection</CardTitle><p className="mt-1 text-sm text-slate-500">Browse the catalogue, inspect a record, and select it for the future calculation workflow.</p></div><ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" /></div></CardHeader><CardContent>{medication ? <SelectedMedication medication={medication} formulationId={selection.selectedFormulationId} onFormulationChange={handleFormulationChange} onClear={clearSelection} /> : <p className="text-sm text-slate-500">No medication selected. Selection is session-only and does not create a recent-medication history.</p>}</CardContent></Card>{evaluation && <SafetyGate evaluation={evaluation} />}{!medication && <MedicationCatalogue onSelectMedication={handleSelect} />}</div>;
}

function SelectedMedication({ medication, formulationId, onFormulationChange, onClear }: { medication: Medication; formulationId: string | null; onFormulationChange: (id: string) => void; onClear: () => void }) { const verified = medication.verificationStatus === "VERIFIED"; return <div className="space-y-4"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Selected medication</p><h2 className="mt-1 text-lg font-semibold text-slate-950">{medication.genericName}</h2><p className="mt-1 text-sm text-slate-500">{medication.category} · {medication.verificationStatus.replaceAll("_", " ")}</p></div><Button type="button" variant="outline" size="sm" onClick={onClear}><RotateCcw className="h-3.5 w-3.5" />Change medication</Button></div>{!verified && <Alert className="border-red-200 bg-red-50"><div className="flex gap-3"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" /><div><p className="text-sm font-semibold text-red-900">Selection is blocked from actionable calculation.</p><p className="mt-1 text-xs leading-5 text-red-800">This medication record is not clinically verified. Do not use it for prescribing or dose calculation.</p></div></div></Alert>}{medication.formulations.length > 0 ? <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-800">Formulation</span><select aria-label="Selected medication formulation" value={formulationId ?? ""} onChange={(event) => onFormulationChange(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-slate-700"><option value="">Choose a formulation</option>{medication.formulations.map((item) => <option key={item.id} value={item.id}>{item.dosageForm} · {item.strength ?? item.concentration ?? "Strength pending"}</option>)}</select></label> : <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-3 text-sm text-slate-500">No formulation is available for selection because this record has no verified formulation data.</p>}</div>; }

function SafetyGate({ evaluation }: { evaluation: SafetyEvaluationResult }) { const blocked = evaluation.overallStatus === "BLOCKED" || evaluation.overallStatus === "INCOMPLETE_INFORMATION"; const Icon = blocked ? AlertTriangle : CheckCircle2; return <Alert className={blocked ? "border-red-200 bg-red-50" : "border-amber-200 bg-amber-50"}><div className="flex gap-3"><Icon className={`mt-0.5 h-5 w-5 shrink-0 ${blocked ? "text-red-600" : "text-amber-600"}`} /><div><p className={`text-sm font-bold ${blocked ? "text-red-900" : "text-amber-900"}`}>Safety gate: {evaluation.overallStatus.replaceAll("_", " ")}</p><p className={`mt-1 text-sm leading-5 ${blocked ? "text-red-800" : "text-amber-800"}`}>{evaluation.explanation}</p>{evaluation.blockingIssues.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-800">{evaluation.blockingIssues.map((issue) => <li key={`${issue.code}-${issue.message}`}>{issue.message}</li>)}</ul>}</div></div></Alert>; }

function evaluateSelection(medication: MedicationRecord, patient: Patient | null, formulation: MedicationRecord["formulations"][number] | null): SafetyEvaluationResult { return evaluateClinicalSafety({ patient: patient ? { reference: patient.reference, age: patient.age, weightKg: patient.weightKg, heightCm: patient.heightCm } : { age: null, weightKg: null }, medication, formulation: formulation ? { formulationId: formulation.id, dosageForm: toCalculationFormulationType(formulation.dosageForm), administrationRoute: formulation.administrationRoute, tabletSplitting: "NOT_PERMITTED" } : null, protocol: null, allergyInformation: { status: "ALLERGY_STATUS_UNKNOWN", entries: [] } }); }

function toCalculationFormulationType(dosageForm: string): "LIQUID" | "TABLET" | "OTHER" { const normalized = dosageForm.trim().toUpperCase(); return normalized === "LIQUID" || normalized === "TABLET" ? normalized : "OTHER"; }
