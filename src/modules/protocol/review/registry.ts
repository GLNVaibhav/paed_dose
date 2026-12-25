import { extracts } from "@/data/card-extracts";
import { clinicalSources } from "@/data/protocol-sources";
import { sourceDrafts } from "@/data/protocol-templates";
import type { ReviewStore } from "./store";

export function importRegistry(store: ReviewStore) {
  for (const extraction of extracts) {
    const sources = clinicalSources.filter((s) => s.sourceId === extraction.extractId);
    const shells = sourceDrafts.filter((d) => d.protocolId === extraction.extractId);
    if (sources.length !== 1 || shells.length !== 1) throw Error("Ambiguous observation registry.");
    store.importObservation({ extraction, source: sources[0], shell: shells[0] });
  }
}
