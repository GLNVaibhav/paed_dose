"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { PatientForm } from "@/components/patient/patient-form";
import { MedicationSelectionPanel } from "@/components/medication/medication-selection-panel";
import type { Patient } from "@/modules/patient/types";
import { ShieldAlert } from "lucide-react";

export default function CalculatorPage() {
  const [patient, setPatient] = useState<Patient | null>(null);
  return <div className="space-y-5"><PatientForm patient={patient} onPatientChange={setPatient} /><MedicationSelectionPanel patient={patient} /><Alert className="border-amber-200 bg-amber-50"><div className="flex gap-3"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" /><div><p className="text-sm font-bold text-amber-900">Calculation and clinical safety gates are active</p><p className="mt-1 text-sm leading-5 text-amber-800">No clinically verified medication protocols or production safety rules are currently supplied. Patient information can be entered and reviewed, but no medication dose, volume, or actionable result will be generated.</p><p className="mt-2 text-xs font-semibold text-amber-900">Any future result must pass the independent clinical safety engine first.</p><Link href="/results" className="mt-3 inline-flex text-xs font-bold text-primary underline-offset-4 hover:underline">Open blocked results view</Link></div></div></Alert></div>;
}
