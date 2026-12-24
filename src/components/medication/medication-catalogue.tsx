"use client";

import { useMemo, useState } from "react";
import { Filter, Search, ShieldAlert } from "lucide-react";
import { MedicationDetail } from "@/components/medication/medication-detail";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getMedications } from "@/data/medications";
import { filterMedications } from "@/modules/medication/search";
import { MEDICATION_CATEGORIES, type MedicationCategory, type VerificationStatus } from "@/modules/medication/types";

const catalog = getMedications();

export function MedicationCatalogue() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<MedicationCategory | "ALL">("ALL");
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus | "ALL">("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const filtered = useMemo(() => filterMedications(catalog, { query, category, verificationStatus }), [query, category, verificationStatus]);
  const selected = selectedId ? catalog.find((medication) => medication.id === selectedId) ?? null : null;

  if (selected) return <MedicationDetail medication={selected} onBack={() => setSelectedId(null)} />;

  return <div className="space-y-7"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="flex items-center gap-2"><Badge>Module 3 · Catalogue</Badge><span className="text-xs font-medium text-slate-400">{catalog.length} candidate records</span></div><h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Medication database</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Search structured medication catalogue entries and review their verification status. This catalogue does not provide prescribing or dose information.</p></div><div className="flex items-center gap-2 text-xs font-medium text-slate-500"><ShieldAlert className="h-4 w-4 text-amber-600" />Verification-first catalogue</div></div><Card className="p-4"><div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_190px]"><div className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search generic or brand name" aria-label="Search medications" className="pl-9" /></div><SelectField label="Category" value={category} onChange={(value) => setCategory(value as MedicationCategory | "ALL")} options={["ALL", ...MEDICATION_CATEGORIES]} /><SelectField label="Verification" value={verificationStatus} onChange={(value) => setVerificationStatus(value as VerificationStatus | "ALL")} options={["ALL", "UNVERIFIED", "UNDER_REVIEW", "VERIFIED", "ARCHIVED"]} /></div><div className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Filter className="h-3.5 w-3.5" />Showing {filtered.length} of {catalog.length} catalogue records</div></Card>{filtered.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((medication) => <MedicationCard key={medication.id} medication={medication} onOpen={() => setSelectedId(medication.id)} />)}</div> : <EmptyResults query={query} />}</div>;
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: readonly string[] }) { return <label className="block"><span className="sr-only">{label}</span><select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-slate-700 shadow-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">{options.map((option) => <option key={option} value={option}>{option === "ALL" ? `All ${label.toLowerCase()}s` : option.replace("_", " ")}</option>)}</select></label>; }
function MedicationCard({ medication, onOpen }: { medication: (typeof catalog)[number]; onOpen: () => void }) { return <button type="button" onClick={onOpen} className="group text-left"><Card className="h-full p-4 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-blue-200 group-hover:shadow-md"><div className="flex items-start justify-between gap-3"><div><h2 className="text-sm font-semibold text-slate-900">{medication.genericName}</h2><p className="mt-1 text-xs text-slate-500">{medication.category}</p></div><StatusPill status={medication.verificationStatus} /></div><div className="mt-4 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500"><p>{medication.formulations.length ? `${medication.formulations.length} formulation(s) listed` : "Formulation details pending verification"}</p><p>{medication.brandNames.length ? `${medication.brandNames.length} brand name(s) listed` : "No verified brand names listed"}</p></div></Card></button>; }
function StatusPill({ status }: { status: VerificationStatus }) { return <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-700">{status.replace("_", " ")}</span>; }
function EmptyResults({ query }: { query: string }) { return <Card className="flex min-h-[230px] flex-col items-center justify-center border-dashed bg-slate-50/60 px-5 text-center"><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm"><Search className="h-5 w-5" /></span><h2 className="text-sm font-semibold text-slate-700">No medicines found</h2><p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">{query ? `No catalogue record matches “${query}”. Try a generic name, brand name, or broader category.` : "No catalogue record matches the selected filters."}</p></Card>; }
