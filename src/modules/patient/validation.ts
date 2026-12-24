import type { PatientDraft, Patient, PatientAge, ValidationErrors } from "@/modules/patient/types";

export const MAX_AGE_YEARS = 18;
export const MAX_WEIGHT_KG = 200;
export const MANUAL_REVIEW_WEIGHT_KG = 100;
export const MAX_HEIGHT_CM = 250;

export function parseNonNegativeNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function calculateAgeFromDob(dateOfBirth: string, today = new Date()): PatientAge | null {
  if (!dateOfBirth) return null;
  const dob = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(dob.getTime()) || dob > today) return null;

  let years = today.getFullYear() - dob.getFullYear();
  let months = today.getMonth() - dob.getMonth();
  if (today.getDate() < dob.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return years >= 0 ? { years, months } : null;
}

export function formatAge(age: PatientAge): string {
  const years = age.years ?? 0;
  const months = age.months ?? 0;
  if (years === 0 && months === 0) return "Newborn";
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? "month" : "months"}`);
  return parts.join(", ");
}

export function sameAge(first: PatientAge, second: PatientAge): boolean {
  return first.years === second.years && first.months === second.months;
}

export function validatePatientDraft(draft: PatientDraft, today = new Date()): { errors: ValidationErrors; patient?: Patient } {
  const errors: ValidationErrors = {};
  const years = parseNonNegativeNumber(draft.age.years?.toString() ?? "");
  const months = parseNonNegativeNumber(draft.age.months?.toString() ?? "");

  if (years === null || months === null) {
    errors.age = "Enter the patient’s age in years and months. Use 0 for newborns.";
  } else if (!Number.isInteger(years) || !Number.isInteger(months) || years > MAX_AGE_YEARS || months > 11 || (years === MAX_AGE_YEARS && months > 0)) {
    errors.age = `Enter an age from 0 years 0 months to ${MAX_AGE_YEARS} years 0 months.`;
  }

  const weight = Number(draft.weightKg);
  if (!draft.weightKg.trim() || !Number.isFinite(weight) || weight <= 0) {
    errors.weightKg = "Enter a positive patient weight in kilograms.";
  } else if (weight > MAX_WEIGHT_KG) {
    errors.weightKg = `Weight above ${MAX_WEIGHT_KG} kg cannot be accepted without manual review.`;
  }

  if (draft.dateOfBirth) {
    const dob = new Date(`${draft.dateOfBirth}T00:00:00`);
    if (Number.isNaN(dob.getTime())) errors.dateOfBirth = "Enter a valid date of birth.";
    else if (dob > today) errors.dateOfBirth = "Date of birth cannot be in the future.";
  }

  if (draft.heightCm.trim()) {
    const height = Number(draft.heightCm);
    if (!Number.isFinite(height) || height <= 0) errors.heightCm = "Height must be a positive value in centimetres.";
    else if (height > MAX_HEIGHT_CM) errors.heightCm = `Height above ${MAX_HEIGHT_CM} cm requires manual review.`;
  }

  if (draft.reference.length > 80) errors.reference = "Reference must be 80 characters or fewer.";

  if (Object.keys(errors).length > 0) return { errors };
  return {
    errors,
    patient: {
      reference: draft.reference.trim() || undefined,
      age: { years: years as number, months: months as number },
      dateOfBirth: draft.dateOfBirth || undefined,
      weightKg: weight,
      heightCm: draft.heightCm.trim() ? Number(draft.heightCm) : undefined,
    },
  };
}
