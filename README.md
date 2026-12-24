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

Module 3 is complete on the `dev` branch. It preserves M1 and M2 and adds a structured medication catalogue at `/medicines`.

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

## Upcoming modules

Future work may add verified formulation content, deterministic weight-based calculations, safety validation, prescription summaries, and clinical references. These are intentionally not implemented in M3.

The next module after M3 is the dosage calculation engine. It must be approved separately before implementation.

## Safety

This foundation is not a substitute for clinical judgement. Any future calculation or medication information must be based on independently verified protocols and reviewed by qualified medical practitioners before use.
