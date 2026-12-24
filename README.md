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

Module 1 is complete on the `dev` branch. It includes:

- A responsive clinical workspace shell with desktop and mobile navigation.
- Dashboard welcome section, six medication category placeholders, empty recent-medicines state, and clinical safety notice.
- Consistent placeholder routes for `/calculator`, `/medicines`, `/references`, and `/settings`.
- No medication calculations, dosage recommendations, drug data, prescriptions, or clinical validation claims.

## Upcoming modules

Future work may add patient management, independently verified Indian medicine formulations and brands, deterministic weight-based calculations, safety validation, medication search, prescription summaries, and clinical references. These are intentionally not implemented in Module 1.

## Safety

This foundation is not a substitute for clinical judgement. Any future calculation or medication information must be based on independently verified protocols and reviewed by qualified medical practitioners before use.
