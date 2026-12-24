import { CalendarDays, CheckCircle2, CircleAlert, Ruler, Scale, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Patient } from "@/modules/patient/types";
import { formatAge } from "@/modules/patient/validation";

type PatientSummaryProps = { patient: Patient | null; hasRequiredInput: boolean; isSaved: boolean };

export function PatientSummary({ patient, hasRequiredInput, isSaved }: PatientSummaryProps) {
  return <Card className="h-fit"><CardHeader className="flex-row items-start justify-between space-y-0"><div><CardTitle>Patient summary</CardTitle><p className="mt-1 text-sm text-slate-500">Review the active patient information.</p></div>{isSaved ? <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600"><CheckCircle2 className="h-4 w-4" />Saved</span> : <UserRound className="h-5 w-5 text-slate-300" />}</CardHeader><CardContent>{patient ? <dl className="divide-y divide-slate-100 rounded-md border border-slate-100 bg-slate-50/60"><SummaryRow icon={UserRound} label="Age" value={formatAge(patient.age)} /><SummaryRow icon={Scale} label="Weight" value={`${patient.weightKg} kg`} /><SummaryRow icon={Ruler} label="Height" value={patient.heightCm ? `${patient.heightCm} cm` : "Not provided"} /><SummaryRow icon={CalendarDays} label="Date of birth" value={patient.dateOfBirth ? formatDate(patient.dateOfBirth) : "Not provided"} /></dl> : <div className="flex min-h-[190px] flex-col items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/60 px-5 text-center"><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm"><CircleAlert className="h-5 w-5" /></span><p className="text-sm font-semibold text-slate-700">{hasRequiredInput ? "Complete the required fields" : "No patient entered"}</p><p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">{hasRequiredInput ? "Resolve the highlighted fields to create a patient summary." : "Enter age and weight to see the patient summary here."}</p></div>}</CardContent></Card>;
}

function SummaryRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) { return <div className="flex items-center gap-3 px-4 py-3"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-slate-400"><Icon className="h-4 w-4" /></span><dt className="flex-1 text-sm text-slate-500">{label}</dt><dd className="text-right text-sm font-semibold text-slate-800">{value}</dd></div>; }
function formatDate(value: string) { return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`)); }
