import Link from "next/link";
import { cardDocument as source } from "@/data/card-document";
import { clinicalFields, extracts, missingFields } from "@/data/card-extracts";
import { medicationRecords } from "@/data/medications";

function label(key: string) {
  return key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
}

export default function ReferencesPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-5 print:hidden">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">Source review</h1>
        <p className="text-sm">
          {source.title} · {source.edition} · {source.author}
        </p>
        <p className="break-all text-xs text-slate-500">SHA-256 · {source.sha256}</p>
      </header>
      <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <strong>Extracted only · not for prescribing.</strong> Source quality has not been assessed. These are
        transcriptions, not verified protocols. The card rounds examples and pairs weights with approximate
        ages. Neither is a calculation rule.
      </div>
      <p className="text-sm">
        {medicationRecords.length} catalogue entries · {extracts.length} observations. Missing means not
        established, not unrestricted.{" "}
        <Link className="text-primary underline" href="/protocols">
          Protocol review
        </Link>
      </p>
      <section className="divide-y rounded-lg border bg-white">
        {medicationRecords.map(([id, name]) => {
          const entries = extracts.filter((e) => e.medicationId === id);
          return (
            <details id={id} key={id} className="scroll-mt-24 p-4">
              <summary className="cursor-pointer font-semibold">
                {name}{" "}
                <span className="ml-2 text-sm font-normal text-slate-600">
                  {entries.length} observations · Unverified
                </span>
              </summary>
              {entries.map((entry) => (
                <article key={entry.extractId} id={entry.extractId} className="mt-4 scroll-mt-24 rounded-lg border p-4 text-sm">
                  <h2 className="font-bold">
                    {entry.genericName} · {entry.row} · p. {entry.page}, Case {entry.caseNumber}
                  </h2>
                  <p className="mb-3 break-all text-xs text-slate-500">{entry.extractId} · Source extracted</p>
                  <Link className="mb-3 inline-block text-sm font-semibold text-primary underline" href={"/protocols#" + entry.extractId}>Inspect linked draft</Link>
                  <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {clinicalFields.map(
                      (field) =>
                        entry[field] && (
                          <div key={field}>
                            <dt className="text-xs font-semibold text-slate-500">{label(field)}</dt>
                            <dd>{entry[field]}</dd>
                          </div>
                        ),
                    )}
                  </dl>
                  <p className="mt-4 border-t pt-3 text-xs leading-5">
                    <strong>Missing:</strong> {missingFields(entry).map(label).join(", ")}
                  </p>
                </article>
              ))}
            </details>
          );
        })}
      </section>
    </div>
  );
}
