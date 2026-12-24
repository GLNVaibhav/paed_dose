import type { RoundingPolicy } from "@/modules/calculator/types";

export function applyRounding(value: number, policy: RoundingPolicy): number {
  if (!Number.isFinite(value)) throw new Error("Cannot round a non-finite value.");
  if (policy.mode === "NONE") return value;
  if (policy.mode === "DECIMAL_PLACES") {
    if (!Number.isInteger(policy.precision) || (policy.precision ?? -1) < 0) throw new Error("Decimal-place rounding requires a non-negative integer precision.");
    const factor = 10 ** (policy.precision ?? 0);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }
  if (!policy.step || !Number.isFinite(policy.step) || policy.step <= 0) throw new Error("Step rounding requires a positive step.");
  return Math.round((value + Number.EPSILON) / policy.step) * policy.step;
}
