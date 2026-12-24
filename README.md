# PaedDose

PaedDose is a responsive clinical workstation for Indian paediatricians and medical practitioners. M1 establishes the shell, M2 adds session-local patient information, and M3 adds a verification-first medication catalogue for future outpatient workflows.

## Technology stack

- Next.js 14 with the App Router
- TypeScript (strict mode)
- Tailwind CSS with shadcn/ui-style local primitives
- Lucide React icons
- Inter typography via `next/font`

## Installation

```bash
npm install
```

## Development commands

```bash
npm run dev       # Start the development server
npm run lint      # Run ESLint
npm run typecheck # Run the TypeScript compiler without emitting files
npm run build     # Create a production build
npm start         # Serve the production build
```

## Project structure

```text
src/
├── app/          # App Router pages, layout, and global styles
├── components/   # Layout, dashboard, and reusable UI components
├── data/         # Navigation, medication catalogue, and source registry
├── lib/           # Shared utilities
├── modules/      # Reserved for future patient, medication, calculator, and safety logic
└── types/        # Shared TypeScript types
tests/            # Reserved for application tests
```

## Current module status

Module 7 is complete on the `dev` branch. It preserves M1–M6.5, adds traceable results and prescription-style presentation, and keeps `/calculator` and `/results` clinically gated because no verified protocols or production safety rules are supplied.

### M2 patient management

- Patient reference: optional, non-identifying label limited to 80 characters.
- Age: required years and months fields, including `0 years, 0 months` for newborns; maximum supported age is 18 years 0 months.
- Date of birth: optional, future dates are rejected. A calculated age is shown when no manual age exists; conflicting manual age and DOB require an explicit choice.
- Weight: required, positive kilograms with decimal values supported. Values above 100 kg are flagged for manual review and values above 200 kg are rejected.
- Height: optional, positive centimetres; values above 250 cm require manual review.
- Actions: Save patient, Edit patient, and Clear patient update the active patient summary without creating fabricated records.

Validation messages identify missing required fields, invalid numeric values, future DOB, age/DOB conflicts, and unreasonable entries. Patient information is held in React session state only; it is not persisted to a database, browser storage, external service, or analytics system. Clearing the patient resets the active state.

Module 1 includes:

- A responsive clinical workspace shell with desktop and mobile navigation.
- Dashboard welcome section, six medication category placeholders, empty recent-medicines state, and clinical safety notice.
- Consistent routes for `/calculator`, `/medicines`, `/references`, and `/settings`.
- No medication calculations, dosage recommendations, prescriptions, or clinical validation claims.

M2 did not implement medication databases, dosage calculations, prescriptions, or clinical recommendations; M3 now adds only the structured catalogue described below.

### M3 medication database

- Strongly typed medication, formulation, source-reference, category, and verification-status models live under `src/modules/medication/`.
- The local catalogue contains 16 requested candidate records: Paracetamol, Ibuprofen, Cetirizine, Levocetirizine, ORS, Zinc, Ondansetron, Metronidazole, Albendazole, Iron preparations, Amoxicillin, Amoxicillin + Clavulanate, Azithromycin, Cefixime, Salbutamol, and Prednisolone.
- All 16 records are explicitly `UNVERIFIED`. No brand names, strengths, concentrations, formulations, routes, or dose-related details have been guessed.
- Search supports generic and brand-name fields; filtering supports all six therapeutic categories and all four verification statuses.
- Detail views expose catalogue metadata and a prominent warning for unverified records: “Information not clinically verified. Do not use for prescribing or dose calculation.”
- Source references are maintained separately in `src/data/medication-sources.ts` and are currently empty until traceable sources are reviewed.

#### Adding a medication safely

1. Add a traceable source to `src/data/medication-sources.ts` with its name, URL or reference identifier, publication/version, and review date.
2. Add or update the `MedicationRecord` in `src/data/medications.ts` using only details directly supported by that source.
3. Keep the record `UNVERIFIED` or `UNDER_REVIEW` until an independent review is complete; do not expose formulations or routes before verification.
4. Run lint, typecheck, build, and the medication search/detail workflow before committing.

## M4 and upcoming modules

Future work may add verified formulation content, prescription summaries, and clinical references. These remain outside the completed M1–M6 scope.

Medication selection does not authorize prescribing or dose calculation. Every future progression must continue through M4 and M5.

### M4 dosage calculation engine

- Pure engine code lives under `src/modules/calculator/` and is independent of React components.
- The protocol model supports `MG_PER_KG_PER_DOSE`, `MG_PER_KG_PER_DAY`, and `FIXED_DOSE`, explicit frequency, age/weight boundaries, route/formulation compatibility, verification status, source references, protocol version, and rounding policy.
- Supported mathematical operations are weight-based per-dose, weight-based daily-dose, fixed-dose, explicit mg/mL liquid conversion, and explicit tablet-strength conversion.
- Results preserve unrounded and rounded values, daily and individual dose values where applicable, protocol version, rounding metadata, validation status, blocking reasons, warnings, and a calculation timestamp.
- Invalid inputs, unverified medication/protocol records, unsupported routes/formulations, missing concentrations, boundary violations, missing rounding policies, and maximum-dose violations are blocked with typed error codes. Excessive results are never silently clamped.
- Synthetic fixtures under `tests/fixtures/` are test-only and never imported by production routes or catalogue data.

The calculation engine is an engineering implementation. No clinically verified dosage protocols are currently supplied. It must not be used for prescribing or patient treatment.

### M5 clinical safety engine

- Pure safety models and evaluation logic live under `src/modules/safety/`.
- Safety rules support patient eligibility, medication/protocol verification, allergy, contraindication, interaction, age/weight restriction, formulation compatibility, and missing-information categories.
- Only verified, traceable safety rules are evaluated. Unverified, under-review, and archived rules are recorded in `skippedUnverifiedRuleIds` and cannot influence decisions.
- Allergy state distinguishes `ALLERGY_PRESENT`, `NO_KNOWN_ALLERGIES_RECORDED`, and `ALLERGY_STATUS_UNKNOWN`. Unknown status is incomplete information, not proof of no allergy. Unverified entries are never represented as confirmed.
- Empty production registries for safety rules, contraindications, and interactions are intentional. No clinical assertions are inferred from medication names.
- `evaluateClinicalSafety` is fail-closed: missing patient data, unverified or archived records, incompatible formulations, missing sources, failed calculations, and verified blocking rules prevent progression.
- Results include a structured audit trail with evaluation id/timestamp, references, evaluated and skipped rules, issues, warnings, and an explanation. `APPROVED_FOR_NEXT_STAGE` means only that configured software checks passed; it is not clinical or prescribing approval.

The clinical safety engine is an engineering framework. It does not constitute a clinically validated prescribing system. Clinical rules require reliable sources and qualified professional review before activation.

### M6 medication search and selection

- `/medicines` provides generic/brand search, category and verification filters, formulation availability filtering, result counts, clear filters, empty states, and detail views.
- The calculator workflow reuses the same catalogue for a session-only medication selection. Changing or clearing a medication clears its formulation selection.
- Formulation controls render only when the selected record actually contains formulation data; no missing strengths, routes, or brands are inferred.
- Selection converts the displayed catalogue item back to the canonical `MedicationRecord` and invokes the M5 safety engine. Current `UNVERIFIED` records, missing protocols, and missing patient information remain blocked.
- No medication selection is a prescribing recommendation, dose calculation, prescription, or authorization for treatment.

### M6.5 clinical protocol management

- `/protocols` provides a local development-only protocol dashboard, registry, editor, review interface, lifecycle status display, and version traceability.
- Protocol lifecycle transitions are controlled by pure workflow functions: `DRAFT`, `SOURCE_PENDING`, `UNDER_CLINICAL_REVIEW`, `REVISION_REQUIRED`, `APPROVED`, `ACTIVE`, `REJECTED`, and `ARCHIVED`.
- The five research-priority templates are empty draft records for Paracetamol, Ibuprofen, Cetirizine, Amoxicillin, and Ondansetron. No dose values, frequencies, durations, age/weight limits, concentrations, brands, contraindications, interactions, or sources are populated.
- `src/data/protocol-sources.ts` is an intentionally empty source registry. Protocol submission requires source IDs that resolve to traceable, acceptable-quality registry entries; structural completeness does not establish clinical correctness.
- Review records require reviewer identity, role, comments, source material, professional qualification, and approval evidence for an approval decision. Rejection and revision requests cannot activate a protocol.
- The M4 bridge can materialize a calculation-ready `DosageProtocol` only from an active, fully structured, source-backed, qualifiedly reviewed record with a verified medication and explicit activation authorization. The production UI supplies no activation authorization, so no calculation-ready protocol is currently available.
- Local React state is development-only and not a secure multi-user approval system. Authentication, authorization, audit persistence, conflict handling, and qualified professional identity verification must be implemented before clinical activation.

The system does not currently contain clinically approved paediatric dosage protocols. It must not be used for prescribing or patient treatment.

### M7 results and prescription summary

- `/results` uses a pure results view-model builder over the actual M4 `CalculationResult`, M5 `SafetyEvaluationResult`, M2 patient, M3 medication, M6 formulation, and M6.5 protocol models.
- The interface separates patient, medication, calculation, clinical safety, and protocol traceability sections. Missing fields display as unavailable; no values are inferred or recalculated in React components.
- M5 blocking issues, M4 blocking results, unverified medication, inactive protocols, missing source references, and absent calculations produce an explicit blocked state.
- A prescription-style summary is rendered only when the calculation succeeds, M5 returns `APPROVED_FOR_NEXT_STAGE`, the medication is verified, the protocol is ACTIVE, and traceable protocol sources are present.
- Browser printing is disabled unless all of those gates pass. The print stylesheet removes application navigation and controls while preserving safety visibility when printing is eventually authorized.
- The current production route intentionally has no patient, medication, calculation, or protocol result and cannot print. Synthetic complete-result fixtures exist only in automated tests.

## Safety

This foundation is not a substitute for clinical judgement. Any future calculation or medication information must be based on independently verified protocols and reviewed by qualified medical practitioners before use.
