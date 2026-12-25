"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Patient, PatientDraft, ValidationErrors } from "@/modules/patient/types";
import { calculateAgeFromDob, formatAge, istMinute, validatePatientDraft, MANUAL_REVIEW_WEIGHT_KG } from "@/modules/patient/validation";
import { PatientSummary } from "./patient-summary";

const blank = (): PatientDraft => ({
  dateOfBirth: "", encounterAt: "", weightKg: "", measuredAt: "", measured: false, reference: "", heightCm: "",
});

export function PatientForm({ patient, onPatientChange }: { patient: Patient | null; onPatientChange: (patient: Patient | null) => void }) {
  const [draft, setDraft] = useState(blank);
  useEffect(() => {
    setDraft(current => current.encounterAt ? current : { ...current, encounterAt: istMinute() });
  }, []);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const age = calculateAgeFromDob(draft.dateOfBirth, draft.encounterAt.slice(0, 10));
  if (patient) return <PatientSummary patient={patient} edit={() => onPatientChange(null)} clear={() => {
    setDraft({ ...blank(), encounterAt: istMinute() }); setErrors({}); onPatientChange(null);
  }} />;

  function update(patch: Partial<PatientDraft>) {
    setDraft(current => ({ ...current, ...patch }));
    setErrors({});
  }
  function field(key: Exclude<keyof PatientDraft, "measured">, label: string, type = "text") {
    return <label className="min-w-0 space-y-2 text-sm font-semibold">
      <span>{label}</span>
      <Input type={type} value={draft[key]} inputMode={key === "weightKg" || key === "heightCm" ? "decimal" : undefined}
        aria-invalid={!!errors[key]} onChange={e => update({ [key]: e.target.value,
          ...(["weightKg", "measuredAt", "dateOfBirth", "encounterAt"].includes(key) ? { measured: false } : {}) })} />
      {errors[key] && <span className="block text-sm text-red-700">{errors[key]}</span>}
    </label>;
  }
  return <Card>
    <CardHeader><CardTitle>Patient details</CardTitle></CardHeader>
    <CardContent>
      <form noValidate className="space-y-5" onSubmit={event => {
        event.preventDefault();
        const result = validatePatientDraft(draft);
        setErrors(result.errors);
        if (result.patient) onPatientChange(result.patient);
      }}>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("encounterAt", "Encounter (IST)", "datetime-local")}
          {field("dateOfBirth", "Date of birth", "date")}
          {field("weightKg", "Measured weight (kg)")}
          {field("measuredAt", "Measured at (IST)", "datetime-local")}
        </div>
        {age && <p className="text-sm">Age at encounter: <strong>{formatAge(age)}</strong></p>}
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1" type="checkbox" checked={draft.measured} onChange={e => update({ measured: e.target.checked })} />
          I confirm this weight was measured, not estimated.
        </label>
        {errors.measured && <p role="alert" className="text-sm text-red-700">{errors.measured}</p>}
        {Number(draft.weightKg) > MANUAL_REVIEW_WEIGHT_KG && <p role="alert">Manual weight review required. Calculation blocked.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("reference", "Patient reference (optional)")}
          {field("heightCm", "Height in cm (optional)")}
        </div>
        <Button type="submit">Confirm patient</Button>
        <Button type="button" variant="ghost" onClick={() => { setDraft({ ...blank(), encounterAt: istMinute() }); setErrors({}); }}>Clear</Button>
      </form>
    </CardContent>
  </Card>;
}
