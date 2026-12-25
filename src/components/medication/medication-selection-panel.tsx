"use client";

import Link from "next/link";
import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResultsSummary } from "@/components/results/results-summary";
import type { Patient } from "@/modules/patient/types";
import { eligibleMeasurement } from "@/modules/patient/validation";
import { availableChoices, evaluateEncounter } from "@/modules/workflow/encounter";
import type { AllergyStatus } from "@/modules/safety/types";
import type { ResultInput } from "@/modules/results/types";

type Option = { id: string; label: string };
function unique(options: Option[]) {
  return Array.from(new Map(options.map((option) => [option.id, option])).values());
}

export function MedicationSelectionPanel({ patient }: { patient: Patient }) {
  const [medicationId, setMedicationId] = useState("");
  const [indication, setIndication] = useState("");
  const [key, setKey] = useState("");
  const [allergy, setAllergy] = useState<AllergyStatus>("ALLERGY_STATUS_UNKNOWN");
  const [result, setResult] = useState<ResultInput | null>(null);
  const [failure, setFailure] = useState(false);
  const options = availableChoices(patient);
  const forMedication = options.filter((o) => o.medication.id === medicationId);
  const protocols = forMedication.filter((o) => o.protocol.indicationId === indication);
  const selected = protocols.find((o) => o.key === key);

  function selector(title: string, options: Option[], value: string, change: (id: string) => void) {
    return (
      <label className="block space-y-2 text-sm font-semibold">
        <span>{title}</span>
        <select
          className="block h-11 w-full rounded-md border bg-white px-3 font-normal"
          value={value}
          onChange={(event) => {
            setResult(null);
            setFailure(false);
            change(event.target.value);
          }}
        >
          <option value="">Choose {title.toLowerCase()}</option>
          {unique(options).map((o) => (
            <option value={o.id} key={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (!eligibleMeasurement(patient, patient.weightKg, patient.age))
    return <p role="alert">Patient data requires review. Calculation blocked.</p>;
  if (!options.length)
    return (
      <Card>
        <CardContent className="flex items-start gap-3 p-5 text-sm">
          <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div className="space-y-2">
            <h2 className="font-semibold">No eligible medication available</h2>
            <p>No verified medicine has an active protocol and reviewed safety coverage for this encounter.</p>
            <Link className="inline-block text-primary underline" href="/references">
              Review source gaps
            </Link>
          </div>
        </CardContent>
      </Card>
    );

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Medication and indication</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {selector(
            "Verified medication",
            options.map((o) => ({ id: o.medication.id, label: o.medication.genericName })),
            medicationId,
            (next) => {
              setMedicationId(next);
              setIndication("");
              setKey("");
            },
          )}
          {medicationId &&
            selector(
              "Indication",
              forMedication.map((o) => ({ id: o.protocol.indicationId, label: o.protocol.indicationId })),
              indication,
              (next) => {
                setIndication(next);
                setKey("");
              },
            )}
          {indication &&
            selector(
              "Applicable protocol and formulation",
              protocols.map((o) => ({
                id: o.key,
                label: [
                  o.protocol.protocolId,
                  o.protocol.protocolVersion,
                  o.formulation.formulationId,
                  o.formulation.administrationRoute,
                ].join(" · "),
              })),
              key,
              setKey,
            )}
          {selected && (
            <>
              {selector(
                "Recorded allergy status",
                [
                  { id: "ALLERGY_STATUS_UNKNOWN", label: "Unknown" },
                  { id: "ALLERGY_PRESENT", label: "Allergy present — review required" },
                  { id: "NO_KNOWN_ALLERGIES_RECORDED", label: "No known allergies recorded" },
                ],
                allergy,
                (next) => setAllergy((next || "ALLERGY_STATUS_UNKNOWN") as AllergyStatus),
              )}
              <Button
                onClick={() => {
                  const next = evaluateEncounter(patient, key, { status: allergy, entries: [] });
                  setResult(next);
                  setFailure(!next);
                }}
              >
                Calculate and check safety
              </Button>
              {failure && <p role="alert">Selection is no longer eligible. Review the encounter.</p>}
            </>
          )}
        </CardContent>
      </Card>
      {result && selected && <ResultsSummary input={result} />}
    </>
  );
}
