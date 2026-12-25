import Decimal from "decimal.js";
import type { PatientDraft, Patient, PatientAge, ValidationErrors, Measurement } from "./types";

export const MAX_AGE_YEARS = 18;
export const MAX_WEIGHT_KG = 200;
export const MANUAL_REVIEW_WEIGHT_KG = 100;
export const MAX_HEIGHT_CM = 250;
const DAY = 86_400_000;
const IST = 330 * 60_000;

export function istMinute(now = new Date()) {
  return new Date(now.getTime() + IST).toISOString().slice(0, 16);
}

// Never parse a local date via the host's timezone, or accept normalised dates.
function calendar(value: string): number | null {
  if (typeof value !== "string") return null;
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(value) ? time : null;
}

function validMinute(value: string) {
  return /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) && calendar(value.slice(0, 10)) !== null;
}

export function calculateAgeFromDob(dateOfBirth: string, encounterDate: string): PatientAge | null {
  const birth = calendar(dateOfBirth);
  const end = calendar(encounterDate);
  if (birth === null || end === null || end < birth) return null;
  const dob = new Date(birth);
  const at = new Date(end);
  // Anchor to the original day, clamped only to the last calendar day of
  // the target month. Do not chain shorter months or divide days by 30.
  function anniversary(offset: number) {
    const month = dob.getUTCMonth() + offset;
    const last = new Date(Date.UTC(dob.getUTCFullYear(), month + 1, 0)).getUTCDate();
    return Date.UTC(dob.getUTCFullYear(), month, Math.min(last, dob.getUTCDate()));
  }
  let count = (at.getUTCFullYear() - dob.getUTCFullYear()) * 12 + at.getUTCMonth() - dob.getUTCMonth();
  if (anniversary(count) > end) count--;
  return { years: Math.floor(count / 12), months: count % 12, days: (end - anniversary(count)) / DAY };
}

export function formatAge(age: PatientAge): string {
  const parts = [[age.years, "year"], [age.months, "month"], [age.days, "day"]] as const;
  return parts.filter(([n, unit]) => n || unit === "day")
    .map(([n, unit]) => n + " " + unit + (n === 1 ? "" : "s")).join(", ");
}

function positiveDecimal(text: string) {
  return typeof text === "string" && /^(?:\d+\.?\d*|\.\d+)$/.test(text) && Number.isFinite(Number(text)) && Number(text) > 0 && new Decimal(text).eq(Number(text));
}

export function validatePatientDraft(draft: PatientDraft, now = new Date()): { errors: ValidationErrors; patient?: Patient } {
  const errors: ValidationErrors = {};
  const { dateOfBirth, encounterAt, measuredAt } = draft;
  const day = typeof encounterAt === "string" ? encounterAt.slice(0, 10) : "";
  const age = calculateAgeFromDob(dateOfBirth, day);
  if (!validMinute(encounterAt) || encounterAt > istMinute(now)) errors.encounterAt = "Enter a valid encounter time, not in the future.";
  if (!age) errors.dateOfBirth = "Enter a valid DOB on or before the encounter.";
  else if (age.years > MAX_AGE_YEARS || (age.years === MAX_AGE_YEARS && (age.months || age.days))) {
    errors.dateOfBirth = "Encounter is beyond the 18th birthday. Manual review required.";
  }
  if (draft.measured !== true) errors.measured = "Confirm measured weight. Estimates cannot be used.";
  if (!positiveDecimal(draft.weightKg) || Number(draft.weightKg) > MAX_WEIGHT_KG) {
    errors.weightKg = "Enter measured kilograms greater than zero and no more than " + MAX_WEIGHT_KG + ".";
  }
  if (!validMinute(measuredAt) || measuredAt > encounterAt || measuredAt.slice(0, 10) < dateOfBirth) {
    errors.measuredAt = "Enter the measurement time between birth and the encounter.";
  } else if (measuredAt.slice(0, 10) !== day) {
    errors.measuredAt = "Stale measurement: review and reweigh on the encounter date (IST).";
  }
  if (draft.heightCm && (!positiveDecimal(draft.heightCm) || Number(draft.heightCm) > MAX_HEIGHT_CM)) {
    errors.heightCm = "Enter a positive height up to " + MAX_HEIGHT_CM + " cm.";
  }
  if (typeof draft.reference !== "string" || draft.reference.length > 80) errors.reference = "Use at most 80 characters.";
  if (Object.keys(errors).length || !age) return { errors };
  return { errors, patient: {
    reference: draft.reference.trim() || undefined, age, dateOfBirth, encounterAt, measuredAt,
    weightSource: "MEASURED", weightKg: Number(draft.weightKg),
    heightCm: draft.heightCm ? Number(draft.heightCm) : undefined,
  } };
}

// Recheck at each engine boundary, not just in the form.
export function eligibleMeasurement(input: Partial<Measurement> | null | undefined, weight: number | null | undefined, age: PatientAge | null | undefined) {
  if (typeof input?.dateOfBirth !== "string" || typeof input.measuredAt !== "string" || typeof input.encounterAt !== "string") return false;
  if (!age || !weight || !Number.isFinite(weight) || weight > MANUAL_REVIEW_WEIGHT_KG) return false;
  const { patient } = validatePatientDraft({
    dateOfBirth: input.dateOfBirth, measuredAt: input.measuredAt, encounterAt: input.encounterAt,
    reference: "", heightCm: "", weightKg: String(weight), measured: input.weightSource === "MEASURED",
  });
  return patient?.weightKg === weight && patient.age.years === age.years &&
    patient.age.months === age.months && patient.age.days === age.days;
}
