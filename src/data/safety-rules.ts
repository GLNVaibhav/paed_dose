import type { SafetyRule } from "@/modules/safety/types";

// Intentionally empty. Clinical rules require traceable sources and qualified
// review before they can be added to a production safety registry.
export const safetyRules: readonly SafetyRule[] = [];
