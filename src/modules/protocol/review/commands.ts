import { z } from "zod";

// Allow content only. Lineage, provenance, identities, decisions and lifecycle
// are never merged from a client draft (including nested unrecognised fields).
const text = z.string().trim().max(4000);
const required = text.min(1);
const number = z.number().finite();
const positive = number.positive();
const list = z.array(required).max(100);
const limit = z
  .object({ value: positive, unit: z.literal("mg") })
  .strict()
  .nullable();
const formulation = z
  .object({
    formulationId: required,
    administrationRoute: required,
    dosageForm: z.enum(["LIQUID", "TABLET", "OTHER"]),
    concentrationMgPerMl: positive.optional(),
    tabletStrengthMg: positive.optional(),
    tabletSplitting: z.enum(["NOT_PERMITTED", "PERMITTED"]),
    permittedTabletFractions: z.array(positive.max(1)).max(16).optional(),
  })
  .strict();

export const contentSchema = z
  .object({
    protocolName: required,
    indication: text,
    indicationDescription: text,
    minimumAgeMonths: number.int().nonnegative().nullable(),
    maximumAgeMonths: number.int().nonnegative().nullable(),
    minimumWeightKg: positive.nullable(),
    maximumWeightKg: positive.nullable(),
    doseBasis: z.enum(["MG_PER_KG_PER_DOSE", "MG_PER_KG_PER_DAY", "FIXED_DOSE"]).nullable(),
    doseValue: positive.nullable(),
    doseUnit: z.literal("mg").nullable(),
    frequency: z.object({ dosesPerDay: positive.int(), label: required }).strict().nullable(),
    roundingPolicy: z
      .discriminatedUnion("mode", [
        z.object({ mode: z.literal("NONE"), description: required }).strict(),
        z.object({ mode: z.literal("STEP"), step: positive, description: required }).strict(),
        z
          .object({
            mode: z.literal("DECIMAL_PLACES"),
            precision: number.int().min(0).max(15),
            description: required,
          })
          .strict(),
      ])
      .nullable(),
    maximumSingleDose: limit,
    maximumDailyDose: limit,
    permittedRoutes: list,
    permittedFormulations: z.array(formulation).max(100),
    formulationId: required.nullable(),
    administrationInstructions: text,
    duration: text,
    contraindicationReferences: list,
    interactionReferences: list,
    requiredClinicalChecks: list,
  })
  .strict();
const scope = { protocolId: required, expectedRevision: z.number().int().positive().safe() };
export const commandSchema = z.discriminatedUnion("action", [
  z.object({ ...scope, action: z.literal("SAVE"), changes: contentSchema.partial() }).strict(),
  z.object({ ...scope, action: z.literal("SUBMIT") }).strict(),
  z.object({ ...scope, action: z.literal("REQUEST_REVISION"), comments: required }).strict(),
  z.object({ ...scope, action: z.literal("REJECT"), comments: required }).strict(),
]);
export type Command = z.infer<typeof commandSchema>;
export type Principal = { subject: string; role: "AUTHOR" | "REVIEWER" };
