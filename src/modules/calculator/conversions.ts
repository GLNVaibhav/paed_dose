export function convertMgToMl(doseMg: number, concentrationMgPerMl: number): number {
  if (!Number.isFinite(doseMg) || doseMg < 0) throw new Error("Dose must be a non-negative finite number.");
  if (!Number.isFinite(concentrationMgPerMl) || concentrationMgPerMl <= 0) throw new Error("Concentration must be a positive finite number in mg/mL.");
  return doseMg / concentrationMgPerMl;
}

export function convertMgToTablets(doseMg: number, tabletStrengthMg: number, tabletSplitting: "NOT_PERMITTED" | "PERMITTED"): number {
  if (!Number.isFinite(doseMg) || doseMg < 0) throw new Error("Dose must be a non-negative finite number.");
  if (!Number.isFinite(tabletStrengthMg) || tabletStrengthMg <= 0) throw new Error("Tablet strength must be a positive finite number in mg per tablet.");
  const quantity = doseMg / tabletStrengthMg;
  if (tabletSplitting === "NOT_PERMITTED" && !Number.isInteger(quantity)) throw new Error("The requested dose is not a whole tablet and tablet splitting is not permitted by the formulation.");
  return quantity;
}
