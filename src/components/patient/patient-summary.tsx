import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Patient } from "@/modules/patient/types";
import { formatAge } from "@/modules/patient/validation";

export function PatientSummary({ patient, edit, clear }: { patient: Patient; edit: () => void; clear: () => void }) {
  return <Card>
    <CardHeader><CardTitle>Patient {patient.reference}</CardTitle></CardHeader>
    <CardContent className="space-y-2 text-sm">
      <p><strong>{formatAge(patient.age)}</strong> · Born {patient.dateOfBirth} · Encounter {patient.encounterAt.replace("T", " ")} IST</p>
      <p><strong>{patient.weightKg} kg</strong> measured {patient.measuredAt.replace("T", " ")} IST {patient.heightCm && " · " + patient.heightCm + " cm"}</p>
      <Button variant="outline" size="sm" onClick={edit}>Edit details</Button>
      <Button variant="ghost" size="sm" onClick={clear}>Clear patient</Button>
    </CardContent>
  </Card>;
}
