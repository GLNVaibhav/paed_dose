import Link from "next/link";
import { MEDICATION_CATEGORIES } from "@/modules/medication/types";
import {
  ArrowRight,
  CircleAlert,
  HeartPulse,
  Pill,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Thermometer,
  Wind,
} from "lucide-react";
import { CategoryCard } from "@/components/dashboard/category-card";
import { extracts } from "@/data/card-extracts";
import { medications } from "@/data/medications";
import { releasedProtocols } from "@/modules/protocol/authority";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const categories = [
  {
    title: MEDICATION_CATEGORIES[0],
    description: "Common outpatient symptom care",
    icon: Thermometer,
    tone: "bg-rose-50 text-rose-600",
  },
  {
    title: MEDICATION_CATEGORIES[1],
    description: "Skin and allergy support",
    icon: Sparkles,
    tone: "bg-violet-50 text-violet-600",
  },
  {
    title: MEDICATION_CATEGORIES[2],
    description: "Gastrointestinal care",
    icon: HeartPulse,
    tone: "bg-amber-50 text-amber-600",
  },
  {
    title: MEDICATION_CATEGORIES[3],
    description: "Review antibiotic records",
    icon: Pill,
    tone: "bg-blue-50 text-blue-600",
  },
  {
    title: MEDICATION_CATEGORIES[4],
    description: "Cough and breathing care",
    icon: Wind,
    tone: "bg-cyan-50 text-cyan-600",
  },
  {
    title: MEDICATION_CATEGORIES[5],
    description: "Browse additional categories",
    icon: Stethoscope,
    tone: "bg-slate-100 text-slate-600",
  },
];

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <Badge>
            <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
            Development workspace
          </Badge>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Paediatric dose review
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
            Review medicines and source evidence before clinical release.
          </p>
        </div>
        <Link
          href="/calculator"
          className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Start new calculation <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
      <section aria-labelledby="categories-heading">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 id="categories-heading" className="text-base font-semibold text-slate-900">
              Medication categories
            </h2>
            <p className="mt-1 text-sm text-slate-500">Browse the catalogue by category.</p>
          </div>
          <span className="hidden text-xs font-medium text-slate-400 sm:block">
            {categories.length} categories
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => (
            <CategoryCard
              key={category.title}
              {...category}
              href={"/medicines?category=" + encodeURIComponent(category.title)}
            />
          ))}
        </div>
      </section>
      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Clinical review</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link
              className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm hover:bg-slate-50"
              href="/references"
            >
              <span>Source observations</span>
              <strong>{extracts.length}</strong>
            </Link>
            <Link
              className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm hover:bg-slate-50"
              href="/medicines"
            >
              <span>Medicines awaiting verification</span>
              <strong>{medications.filter((m) => m.verificationStatus !== "VERIFIED").length}</strong>
            </Link>
            <Link
              className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm hover:bg-slate-50"
              href="/protocols"
            >
              <span>Active protocols</span>
              <strong>{releasedProtocols().length}</strong>
            </Link>
          </CardContent>
        </Card>
        <Alert className="border-blue-100 bg-blue-50/60">
          <div className="flex gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-primary shadow-sm">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Clinical safety notice</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Medication calculations must be based on verified clinical protocols and reviewed by a qualified
                medical practitioner before use.
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-primary">
                <CircleAlert className="h-3.5 w-3.5" />
                Development only · No patient care or prescribing
              </div>
            </div>
          </div>
        </Alert>
      </div>
    </div>
  );
}
