import Decimal from "decimal.js";
import type { RoundingPolicy } from "./types";

// Keep intermediate calculations decimal, independent of global library settings.
export const Amount = Decimal.clone({ precision: 64, rounding: Decimal.ROUND_HALF_UP });

export function exactNumber(amount: Decimal) {
  const number = amount.toNumber();
  if (!Number.isFinite(number) || !amount.eq(number)) throw new Error("An explicit representable rounding policy is required.");
  return number;
}

export function applyRounding(value: number | Decimal, policy: RoundingPolicy): number {
  const amount = new Amount(value);
  if (!amount.isFinite() || amount.isNegative()) throw new Error("Invalid amount.");
  switch (policy.mode) {
    case "NONE":
      return exactNumber(amount);
    case "DECIMAL_PLACES":
      if (policy.precision === undefined || !Number.isSafeInteger(policy.precision) || policy.precision < 0 || policy.precision > 15)
        throw new Error("Unsupported precision.");
      return exactNumber(amount.toDecimalPlaces(policy.precision));
    case "STEP":
      if (!policy.step || !Number.isFinite(policy.step) || policy.step <= 0) throw new Error("Step rounding requires a positive finite step.");
      return exactNumber(amount.toNearest(policy.step));
    default:
      throw new Error("Unsupported rounding mode.");
  }
}
