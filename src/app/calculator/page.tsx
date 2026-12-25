"use client";

import { useState } from "react";
import { PatientForm } from "@/components/patient/patient-form";
import { MedicationSelectionPanel } from "@/components/medication/medication-selection-panel";
import type { Patient } from "@/modules/patient/types";

export default function CalculatorPage() {
  const [patient, setPatient] = useState<Patient | null>(null);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold">Dose calculator</h1>
      <p className="text-sm text-amber-900">
        Development only · No clinical releases. Use test data, not patient identifiers.
      </p>
      <PatientForm patient={patient} onPatientChange={setPatient} />
      {patient && <MedicationSelectionPanel patient={patient} />}
    </div>
  );
}
