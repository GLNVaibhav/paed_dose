"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Check, Pencil, RotateCcw, Save, ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PatientSummary } from "@/components/patient/patient-summary";
import type { DobConflict, Patient, PatientDraft, ValidationErrors } from "@/modules/patient/types";
import { calculateAgeFromDob, formatAge, MANUAL_REVIEW_WEIGHT_KG, sameAge, validatePatientDraft } from "@/modules/patient/validation";

const emptyDraft: PatientDraft = { reference: "", age: { years: null, months: null }, dateOfBirth: "", weightKg: "", heightCm: "" };

export function PatientForm({ onPatientChange }: { onPatientChange?: (patient: Patient | null) => void }) {
  const [draft, setDraft] = useState<PatientDraft>(emptyDraft);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [conflict, setConflict] = useState<DobConflict>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isEditing, setIsEditing] = useState(true);
  const [today, setToday] = useState("");

  useEffect(() => setToday(new Date().toISOString().slice(0, 10)), []);

  const weightReview = useMemo(() => Number(draft.weightKg) > MANUAL_REVIEW_WEIGHT_KG, [draft.weightKg]);
  const hasRequiredInput = draft.age.years !== null || draft.age.months !== null || draft.weightKg.trim() !== "";
  const disabled = isSaved && !isEditing;

  function updateDraft<K extends keyof PatientDraft>(key: K, value: PatientDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setIsSaved(false);
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function updateAge(key: "years" | "months", rawValue: string) {
    const value = rawValue === "" ? null : Number(rawValue);
    const nextAge = { ...draft.age, [key]: Number.isFinite(value) ? value : null };
    setDraft((current) => ({ ...current, age: nextAge }));
    setIsSaved(false);
    setErrors((current) => ({ ...current, age: undefined }));
    if (draft.dateOfBirth) {
      const calculatedAge = calculateAgeFromDob(draft.dateOfBirth);
      if (calculatedAge && (nextAge.years !== null || nextAge.months !== null)) {
        setConflict(sameAge({ years: nextAge.years ?? 0, months: nextAge.months ?? 0 }, calculatedAge) ? null : { calculatedAge, message: `This date of birth corresponds to ${formatAge(calculatedAge)}. Choose which age to use.` });
      }
    }
  }

  function handleDobChange(value: string) {
    updateDraft("dateOfBirth", value);
    if (!value) {
      setConflict(null);
      return;
    }
    const calculatedAge = calculateAgeFromDob(value);
    if (!calculatedAge) {
      setErrors((current) => ({ ...current, dateOfBirth: "Date of birth cannot be in the future." }));
      setConflict(null);
      return;
    }
    if (draft.age.years !== null || draft.age.months !== null) {
      const enteredAge = { years: draft.age.years ?? 0, months: draft.age.months ?? 0 };
      setConflict(sameAge(enteredAge, calculatedAge) ? null : { calculatedAge, message: `This date of birth corresponds to ${formatAge(calculatedAge)}. Choose which age to use.` });
    } else {
      setDraft((current) => ({ ...current, age: calculatedAge }));
    }
  }

  function useDobAge() {
    if (!conflict) return;
    setDraft((current) => ({ ...current, age: conflict.calculatedAge }));
    setConflict(null);
    setErrors((current) => ({ ...current, age: undefined }));
  }

  function keepEnteredAge() { setConflict(null); }

  function handleSave() {
    const result = validatePatientDraft(draft);
    if (conflict) {
      setErrors((current) => ({ ...current, age: "Resolve the date-of-birth and age mismatch before saving." }));
      return;
    }
    setErrors(result.errors);
    if (!result.patient) return;
    setPatient(result.patient);
    onPatientChange?.(result.patient);
    setIsSaved(true);
    setIsEditing(false);
  }

  function handleClear() {
    setDraft(emptyDraft);
    setPatient(null);
    onPatientChange?.(null);
    setErrors({});
    setConflict(null);
    setIsSaved(false);
    setIsEditing(true);
  }

  return <div className="space-y-6"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Patient management</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Patient details</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Enter the basic patient information needed to prepare a future calculation workflow. No medication recommendations are provided here.</p></div><div className="flex items-center gap-2 text-xs font-medium text-slate-500"><ShieldCheck className="h-4 w-4 text-primary" />Session-only information</div></div>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]"><Card><CardHeader><CardTitle>Patient details</CardTitle><p className="text-sm text-slate-500">Required fields are marked with an asterisk.</p></CardHeader><CardContent><form className="space-y-6" onSubmit={(event) => { event.preventDefault(); handleSave(); }} noValidate><div className="grid gap-5 sm:grid-cols-2"><Field label="Patient reference" hint="Optional, non-identifying label" error={errors.reference} className="sm:col-span-2"><Input value={draft.reference} onChange={(event) => updateDraft("reference", event.target.value)} placeholder="e.g. Clinic-042" maxLength={80} disabled={disabled} aria-invalid={Boolean(errors.reference)} /></Field><Field label="Age" required hint="Enter 0 years and 0 months for a newborn" error={errors.age} className="sm:col-span-2"><div className="grid grid-cols-2 gap-3"><div className="relative"><Input type="number" min="0" max="18" step="1" value={draft.age.years ?? ""} onChange={(event) => updateAge("years", event.target.value)} placeholder="0" disabled={disabled} aria-label="Age in years" aria-invalid={Boolean(errors.age)} /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">years</span></div><div className="relative"><Input type="number" min="0" max="11" step="1" value={draft.age.months ?? ""} onChange={(event) => updateAge("months", event.target.value)} placeholder="0" disabled={disabled} aria-label="Age in months" aria-invalid={Boolean(errors.age)} /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">months</span></div></div></Field><Field label="Date of birth" hint="Optional; future dates are blocked" error={errors.dateOfBirth}><div className="relative"><Input type="date" max={today || undefined} value={draft.dateOfBirth} onChange={(event) => handleDobChange(event.target.value)} disabled={disabled} aria-invalid={Boolean(errors.dateOfBirth)} className="pr-10" /><CalendarDays className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" /></div></Field><Field label="Weight" required hint="Kilograms; decimal values accepted" error={errors.weightKg}><div className="relative"><Input type="number" min="0" step="0.01" value={draft.weightKg} onChange={(event) => updateDraft("weightKg", event.target.value)} placeholder="e.g. 16.5" disabled={disabled} aria-invalid={Boolean(errors.weightKg)} className="pr-10" /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">kg</span></div>{weightReview && !errors.weightKg && <p className="mt-1.5 text-xs text-amber-700">Weight above 100 kg will be flagged for manual review.</p>}</Field><Field label="Height" hint="Optional; centimetres" error={errors.heightCm}><div className="relative"><Input type="number" min="0" step="0.1" value={draft.heightCm} onChange={(event) => updateDraft("heightCm", event.target.value)} placeholder="e.g. 102" disabled={disabled} aria-invalid={Boolean(errors.heightCm)} className="pr-10" /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">cm</span></div></Field></div>
      {conflict && <Alert className="border-amber-200 bg-amber-50"><div className="flex gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" /><div><p className="text-sm font-semibold text-amber-900">Age and date of birth do not match</p><p className="mt-1 text-sm leading-5 text-amber-800">{conflict.message}</p><div className="mt-3 flex flex-wrap gap-2"><Button type="button" size="sm" onClick={useDobAge}><Check className="h-3.5 w-3.5" />Use DOB age</Button><Button type="button" size="sm" variant="outline" onClick={keepEnteredAge}>Keep entered age</Button></div></div></div></Alert>}
      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between"><Button type="button" variant="ghost" onClick={handleClear}><RotateCcw className="h-4 w-4" />Clear patient</Button><div className="flex flex-col gap-2 sm:flex-row">{isSaved && !isEditing && <Button type="button" variant="outline" onClick={() => setIsEditing(true)}><Pencil className="h-4 w-4" />Edit patient</Button>}{(!isSaved || isEditing) && <Button type="submit"><Save className="h-4 w-4" />Save patient</Button>}</div></div></form></CardContent></Card><PatientSummary patient={patient} hasRequiredInput={hasRequiredInput} isSaved={isSaved && !isEditing} /></div><p className="text-xs leading-5 text-slate-400">Patient information is treated as input data only. Verify all entered values independently before any future clinical workflow.</p></div>;
}

function Field({ label, required, hint, error, className, children }: { label: string; required?: boolean; hint: string; error?: string; className?: string; children: React.ReactNode }) { return <div className={className}><label className="mb-1.5 block text-sm font-semibold text-slate-800">{label}{required && <span className="ml-1 text-primary" aria-hidden="true">*</span>}</label><p className="mb-2 text-xs text-slate-500">{hint}</p>{children}{error && <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}</div>; }
