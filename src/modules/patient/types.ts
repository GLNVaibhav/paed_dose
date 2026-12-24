export type PatientAge = {
  years: number | null;
  months: number | null;
};

export type PatientDraft = {
  reference: string;
  age: PatientAge;
  dateOfBirth: string;
  weightKg: string;
  heightCm: string;
};

export type Patient = {
  reference?: string;
  age: PatientAge;
  dateOfBirth?: string;
  weightKg: number;
  heightCm?: number;
};

export type ValidationErrors = Partial<Record<keyof PatientDraft | "age" | "dateOfBirth" | "weightKg" | "heightCm", string>>;

export type DobConflict = {
  calculatedAge: PatientAge;
  message: string;
} | null;
