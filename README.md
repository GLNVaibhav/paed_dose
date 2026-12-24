# PaedDose

PaedDose is a responsive clinical workstation foundation for Indian paediatricians and medical practitioners. Module 1 establishes the application shell, navigation, dashboard, and safe placeholders for future outpatient medication workflows.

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
├── data/         # Navigation and future static data sources
├── lib/           # Shared utilities
├── modules/      # Reserved for future patient, medication, calculator, and safety logic
└── types/        # Shared TypeScript types
tests/            # Reserved for application tests
```

## Current module status

Module 2 is complete on the `dev` branch. It includes the M1 foundation plus a patient-information workflow integrated into `/calculator`.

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
- Consistent placeholder routes for `/calculator`, `/medicines`, `/references`, and `/settings`.
- No medication calculations, dosage recommendations, drug data, prescriptions, or clinical validation claims.

M2 also does not implement medication databases, dosage calculations, prescriptions, or clinical recommendations.

## Upcoming modules

Future work may add independently verified Indian medicine formulations and brands, deterministic weight-based calculations, safety validation, medication search, prescription summaries, and clinical references. These are intentionally not implemented in M2.

The next module after M2 is the medication database. It must be approved separately before implementation.

## Safety

This foundation is not a substitute for clinical judgement. Any future calculation or medication information must be based on independently verified protocols and reviewed by qualified medical practitioners before use.
