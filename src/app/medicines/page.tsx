import { Suspense } from "react";
import { MedicationCatalogue } from "@/components/medication/medication-catalogue";

export default function MedicinesPage() {
  return (
    <Suspense fallback={null}>
      <MedicationCatalogue />
    </Suspense>
  );
}
