export type PatientAge = { years: number; months: number; days: number };

// Local encounter and measurement times are IST, at minute precision.
export type Measurement = {
  dateOfBirth: string;
  encounterAt: string;
  measuredAt: string;
  weightSource: "MEASURED";
};

export type PatientDraft = Omit<Measurement, "weightSource"> & {
  reference: string;
  weightKg: string;
  heightCm: string;
  measured: boolean;
};

export type Patient = Measurement & {
  reference?: string;
  age: PatientAge;
  weightKg: number;
  heightCm?: number;
};

export type ValidationErrors = Partial<Record<keyof PatientDraft, string>>;
