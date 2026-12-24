import type { ContraindicationRecord, DrugInteractionRecord } from "@/modules/safety/types";

// No contraindications or interactions are inferred from medication names.
export const contraindications: readonly ContraindicationRecord[] = [];
export const drugInteractions: readonly DrugInteractionRecord[] = [];
