import { Amount, exactNumber } from "./rounding";

export function convertMgToMl(doseMg: number, concentrationMgPerMl: number): number {
  if (!Number.isFinite(doseMg) || doseMg < 0) throw new Error("Dose must be a non-negative finite number.");
  if (!Number.isFinite(concentrationMgPerMl) || concentrationMgPerMl <= 0) throw new Error("Concentration must be a positive finite number in mg/mL.");
  return exactNumber(new Amount(doseMg).div(concentrationMgPerMl));
}

export function convertMgToTablets(doseMg: number, tabletStrengthMg: number, tabletSplitting: "NOT_PERMITTED" | "PERMITTED", fractions: readonly number[] = []): number {
  if (!Number.isFinite(doseMg) || doseMg < 0) throw new Error("Dose must be a non-negative finite number.");
  if (!Number.isFinite(tabletStrengthMg) || tabletStrengthMg <= 0) throw new Error("Tablet strength must be a positive finite number in mg per tablet.");
  if (!["NOT_PERMITTED", "PERMITTED"].includes(tabletSplitting)) throw new Error("Missing splitting policy.");
  const quantity = exactNumber(new Amount(doseMg).div(tabletStrengthMg));
  if (tabletSplitting === "NOT_PERMITTED" && !Number.isInteger(quantity)) throw new Error("The requested dose is not a whole tablet and tablet splitting is not permitted by the formulation.");
  if (!Number.isInteger(quantity) && !fractions.some(fraction =>
    Number.isFinite(fraction) && fraction > 0 && fraction < 1 && new Amount(quantity).modulo(1).eq(fraction)))
    throw new Error("No reviewed tablet fraction matches the requested quantity.");
  return quantity;
}
