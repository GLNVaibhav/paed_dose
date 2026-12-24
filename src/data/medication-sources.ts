import type { SourceReference } from "@/modules/medication/types";

// Sources are deliberately separate from catalogue records. Add a source only
// after its identity, version, URL/reference, and review date are verified.
export const medicationSources: readonly SourceReference[] = [];
