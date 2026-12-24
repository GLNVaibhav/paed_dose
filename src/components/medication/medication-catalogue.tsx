"use client";

import { useMemo, useState } from "react";
import { Filter, RotateCcw, Search, ShieldAlert } from "lucide-react";
import { MedicationDetail } from "@/components/medication/medication-detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getMedications } from "@/data/medications";
import { filterMedications, getMedicationFilterOptions, type MedicationFilters } from "@/modules/medication/search";
import { MEDICATION_CATEGORIES, type Medication, type MedicationCategory, type VerificationStatus } from "@/modules/medication/types";

const catalog = getMedications();
const filterOptions = getMedicationFilterOptions(catalog);
const initialFilters: MedicationFilters = {
  query: "", category: "ALL", verificationStatus: "ALL", dosageForm: "ALL", administrationRoute: "ALL", formulationAvailability: "ALL",
};

export function MedicationCatalogue({ onSelectMedication }: { onSelectMedication?: (medication: Medication) => void }) {
  const [filters, setFilters] = useState<MedicationFilters>(initialFilters);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const filtered = useMemo(() => filterMedications(catalog, filters), [filters]);
  const selected = selectedId ? catalog.find((medication) => medication.id === selectedId) ?? null : null;
  const setFilter = <K extends keyof MedicationFilters,>(key: K, value: MedicationFilters[K]) => setFilters((current) => ({ ...current, [key]: value }));

  if (selected) return <MedicationDetail medication={selected} onBack={() => setSelectedId(null)} onSelect={onSelectMedication} />;

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2"><Badge>{onSelectMedication ? "Medication selection" : "Module 3 · Catalogue"}</Badge><span className="text-xs font-medium text-slate-400">{catalog.length} candidate records</span></div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{onSelectMedication ? "Select a medication" : "Medication database"}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Search and inspect structured catalogue entries. Selection does not provide prescribing guidance or authorize dose calculation.</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500"><ShieldAlert className="h-4 w-4 text-amber-600" />Verification-first catalogue</div>
      </header>
      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_190px_170px_170px]">
          <div className="relative md:col-span-2 xl:col-span-1"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" /><Input value={filters.query} onChange={(event) => setFilter("query", event.target.value)} placeholder="Search generic or brand name" aria-label="Search medications" className="pl-9" /></div>
          <SelectField label="Category" value={filters.category} onChange={(value) => setFilter("category", value as MedicationCategory | "ALL")} options={["ALL", ...MEDICATION_CATEGORIES]} />
          <SelectField label="Verification" value={filters.verificationStatus} onChange={(value) => setFilter("verificationStatus", value as VerificationStatus | "ALL")} options={["ALL", "UNVERIFIED", "UNDER_REVIEW", "VERIFIED", "ARCHIVED"]} />
          <SelectField label="Formulations" value={filters.formulationAvailability} onChange={(value) => setFilter("formulationAvailability", value as MedicationFilters["formulationAvailability"])} options={["ALL", "WITH_FORMULATION", "WITHOUT_FORMULATION"]} />
        </div>
        {(filterOptions.dosageForms.length > 0 || filterOptions.administrationRoutes.length > 0) && <div className="mt-3 grid gap-3 sm:grid-cols-2"><SelectField label="Dosage form" value={filters.dosageForm} onChange={(value) => setFilter("dosageForm", value)} options={["ALL", ...filterOptions.dosageForms]} /><SelectField label="Route" value={filters.administrationRoute} onChange={(value) => setFilter("administrationRoute", value)} options={["ALL", ...filterOptions.administrationRoutes]} /></div>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span className="flex items-center gap-2"><Filter className="h-3.5 w-3.5" />Showing {filtered.length} of {catalog.length} catalogue records</span><Button type="button" variant="ghost" size="sm" onClick={() => setFilters(initialFilters)} disabled={JSON.stringify(filters) === JSON.stringify(initialFilters)}><RotateCcw className="h-3.5 w-3.5" />Clear filters</Button></div>
      </Card>
      {filtered.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((medication) => <MedicationCard key={medication.id} medication={medication} onOpen={() => setSelectedId(medication.id)} />)}</div> : <EmptyResults query={filters.query} />}
    </div>
  );
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: readonly string[] }) {
  return <label className="block"><span className="sr-only">{label}</span><select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-slate-700 shadow-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">{options.map((option) => <option key={option} value={option}>{option === "ALL" ? `All ${label.toLowerCase()}s` : option.replaceAll("_", " ")}</option>)}</select></label>;
}

function MedicationCard({ medication, onOpen }: { medication: Medication; onOpen: () => void }) {
  const verified = medication.verificationStatus === "VERIFIED";
  return <button type="button" onClick={onOpen} className="group text-left"><Card className={`h-full p-4 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md ${verified ? "group-hover:border-emerald-200" : "border-red-100 bg-red-50/20"}`}><div className="flex items-start justify-between gap-3"><div><h2 className="text-sm font-semibold text-slate-900">{medication.genericName}</h2><p className="mt-1 text-xs text-slate-500">{medication.category}</p></div><StatusPill status={medication.verificationStatus} /></div><div className="mt-4 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500"><p>{medication.therapeuticClass ?? "Therapeutic class pending verification"}</p><p>{medication.formulations.length ? `${medication.formulations.length} formulation(s) listed` : "Formulation details pending verification"}</p>{!verified && <p className="mt-2 font-semibold text-red-700">Not available for actionable calculation</p>}</div></Card></button>;
}

function StatusPill({ status }: { status: VerificationStatus }) {
  const styles = status === "VERIFIED" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : status === "UNDER_REVIEW" ? "border-amber-200 bg-amber-50 text-amber-700" : status === "ARCHIVED" ? "border-slate-200 bg-slate-100 text-slate-600" : "border-red-200 bg-red-50 text-red-700";
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${styles}`}>{status.replaceAll("_", " ")}</span>;
}

function EmptyResults({ query }: { query: string }) { return <Card className="flex min-h-[230px] flex-col items-center justify-center border-dashed bg-slate-50/60 px-5 text-center"><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm"><Search className="h-5 w-5" /></span><h2 className="text-sm font-semibold text-slate-700">No medicines found</h2><p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">{query ? `No catalogue record matches “${query}”. Try a generic name, brand name, or broader category.` : "No catalogue record matches the selected filters."}</p></Card>; }
