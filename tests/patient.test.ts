import assert from "node:assert/strict";
import test from "node:test";
import { calculateAgeFromDob as age, eligibleMeasurement, formatAge, istMinute, validatePatientDraft } from "../src/modules/patient/validation";

const now = new Date("2026-01-01T00:00:00Z");
const draft = { dateOfBirth: "2025-12-31", encounterAt: "2026-01-01T05:30", measuredAt: "2026-01-01T05:29", weightKg: "3.025", measured: true, reference: "", heightCm: "" };

test("birth date, neonate, infant and month end use completed calendar units", () => {
  assert.equal(formatAge(age("2026-01-01", "2026-01-01")!), "0 days");
  assert.equal(formatAge(age("2025-12-31", "2026-01-01")!), "1 day");
  assert.deepEqual(age("2025-01-31", "2025-02-27"), { years: 0, months: 0, days: 27 });
  assert.deepEqual(age("2025-01-31", "2025-02-28"), { years: 0, months: 1, days: 0 });
  assert.deepEqual(age("2025-01-31", "2025-03-30"), { years: 0, months: 1, days: 30 });
  assert.deepEqual(age("2024-02-29", "2025-02-28"), { years: 1, months: 0, days: 0 });
  assert.deepEqual(age("2024-02-29", "2028-02-28"), { years: 3, months: 11, days: 30 });
  assert.equal(istMinute(new Date("2025-12-31T18:30Z")), "2026-01-01T00:00");
});

test("impossible DOBs, future times, stale and out-of-order measurements block", () => {
  for (const dateOfBirth of ["", "2025-02-29", "2025-04-31", "2026-01-02", "2007-12-31", "2025-1-01"]) {
    assert.ok(validatePatientDraft({ ...draft, dateOfBirth }, now).errors.dateOfBirth);
  }
  for (const measuredAt of ["", "2026-01-01T05:31", "2026-01-01T24:00", "2025-12-30T23:59"]) {
    assert.ok(validatePatientDraft({ ...draft, measuredAt }, now).errors.measuredAt);
  }
  assert.match(validatePatientDraft({ ...draft, measuredAt: "2025-12-31T23:59" }, now).errors.measuredAt!, /Stale/);
  assert.ok(validatePatientDraft({ ...draft, encounterAt: "2026-01-01T05:31" }, now).errors.encounterAt);
});

test("only measured kilograms with a matching DOB-derived age pass", () => {
  for (const weightKg of ["", " ", "NaN", "Infinity", "0", "-1", "1e1", "0x1", "201", "2kg"]) {
    assert.ok(validatePatientDraft({ ...draft, weightKg }, now).errors.weightKg);
  }
  assert.equal(validatePatientDraft({ ...draft, measured: false }, now).patient, undefined);
  const patient = validatePatientDraft({ ...draft, age: { years: 12 } } as typeof draft, now).patient!;
  assert.equal(patient.age.days, 1);
  assert.equal(patient.weightKg, 3.025);
  assert.ok(eligibleMeasurement(patient, patient.weightKg, patient.age));
  assert.ok(!eligibleMeasurement(patient, patient.weightKg, { ...patient.age, days: 0 }));
  assert.ok(!eligibleMeasurement(patient, 101, patient.age));
});

test("calendar boundaries, manual review limits and precision do not silently change inputs", () => {
  assert.equal(age("2020-04-31", "2026-01-01"), null);
  assert.equal(age("2025-12-30", "2025-12-29"), null);
  assert.deepEqual(age("2024-01-31", "2024-02-29"), { years: 0, months: 1, days: 0 });
  assert.equal(validatePatientDraft({ ...draft, weightKg: "2.00000000000000001" }, now).patient, undefined);
  const older = validatePatientDraft({ ...draft, dateOfBirth: "2008-01-01" }, now);
  assert.equal(older.patient?.age.years, 18);
  assert.ok(validatePatientDraft({ ...draft, measuredAt: "2026-02-30T08:00" }, now).errors.measuredAt);
});
