# PaedDose

Development-only paediatric dose and source review for India. **No production clinical releases. Do not use for patient care.** See the [ranked repository audit, data contract and release dependencies](docs/M8-audit.md).

## Technology stack

- Next.js 14 with the App Router
- TypeScript (strict mode)
- Tailwind CSS with shadcn/ui-style local primitives
- Lucide React icons
- Local system fonts (no build-time Google request)

## Installation

```bash
pnpm install --frozen-lockfile
```

## Development commands

```bash
npm run dev       # Start the development server
npm test          # Run all application and boundary tests (Node 24)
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
├── modules/      # Patient, medication, protocol, engine, safety, workflow and result logic
└── types/        # Shared TypeScript types
tests/            # Node test suites and isolated synthetic fixtures
```

## Current module status

[M9.1 versioned review](docs/M9.1-review.md) extends the M8 baseline. Node 24 is required for the server review adapter and tests. Verified medication + independent clinical release + reviewed safety coverage are required before even offering a prescribing choice. The release and coverage registries have **zero** entries.

### M1 workspace and M2 patient management

- The dashboard links each category to a filtered review catalogue. `/calculator` retains a single in-memory encounter. No patient record is sent to the server or saved to storage.
- Required: full DOB, encounter time, actual measured kg, measurement time and confirmation. No separate manual age, age-to-weight or weight-to-age inference. Non-identifying reference and height remain optional.
- IST dates, completed years/months/days with original-day month anchoring. Birthday on a missing calendar day clamps to month end. Birth date displays zero completed days. This is calendar age, **not** elapsed neonatal hours, gestation or corrected age. The existing eligibility model is completed months only. Do not map neonatal, preterm, day- or hour-specific guidance onto it.
- Stale means measured before the local encounter date. Such measurements block pending review/reweighing. Future, pre-birth and post-encounter measurements are invalid. Same-day is a provisional engineering hold, **not** an approved freshness standard. DOB is required for this exact-age workflow. No fallback exists for uncertain DOB.
- Development limits carried over: through the 18th birthday; positive kg up to 200, with manual review above 100; optional positive height up to 250 cm. These are not protocol eligibility rules. Edits clear downstream state. Patient details and calculations are not persisted. Use non-identifying test data only.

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

## Calculation and governance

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

M4 is arithmetic, not release authority. Decimal intermediate values use decimal.js and half-up ties for explicit decimal or step rounding. We check both pre-rounding and delivered single and daily exposures. Conversion requires matching route, formulation and explicit supported strength. Fractional tablets require the exact authorised fraction. Repeating decimal outputs without an explicit representable policy fail closed. The request snapshot (including weight evidence, protocol, frequency, units, strength, rounding, sources and timestamps) is detached from caller edits and kept in memory only. Blocked attempts remain inspectable to tests/audit; these numbers are not result or prescription data.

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
- Catalogue records can be inspected but do not create calculator selections. Changes in patient, medicine, indication or formulation invalidate the dependent result.
- `src/modules/workflow/encounter.ts` is the encounter entry point. It re-resolves choices against released snapshot, verified medicine, eligible patient, strength/route, sourced protocol and reviewed rule coverage; calls M4 then M5 and links the evaluation to the exact calculation ID. A clean engine status in isolation is never a release.

### M6.5 clinical protocol management

- `/protocols` exposes the registry, read-only evidence and a review-only editor. It is not a clinical approval system.
- Only author draft saves, structurally valid and assessed submissions, independent revision requests and rejections are persisted. The API has no approve or activate command.
- The five original blank templates remain separate from the 38 source-linked observations. Each observation creates a distinct evidence-only draft with an extraction ID. All executable quantities, frequency, strength, limits, age/weight ranges, routes and policies start unset.
- `/references` is a non-prescribing review view. It shows explicit gaps for every catalogue match and links directly to `/protocols`. The card registry is unassessed, not an approved clinical source. Original bytes are not redistributed. Check the SHA-256 in `src/data/card-document.ts` against the exact supplied PDF.
- Review records require reviewer identity, role, comments, source material, professional qualification, and approval evidence for an approval decision. Rejection and revision requests cannot activate a protocol.
- A new extraction remains SOURCE_EXTRACTED (SOURCE_PENDING on its associated draft). Reconcile gaps and validate source quality before UNDER_CLINICAL_REVIEW. APPROVED means clinical approval, distinct from ACTIVE. Self-reported credentials, an authorization boolean, or an ACTIVE-shaped object do not grant release. Clinical approval and activation are independently locked. See `src/modules/protocol/authority.ts`.
- The editor is read-only without trusted server sessions. The engineering review adapter stores source-linked draft versions, revision requests and rejections. It cannot approve or release. See [review setup, tests, hosting options and remaining blockers](docs/M9.1-review.md).

The system does not currently contain clinically approved paediatric dosage protocols. It must not be used for prescribing or patient treatment.

### M7 results

- Results belong to the same calculator encounter. `/results` redirects there instead of creating a separate empty result.
- A detached, incomplete, synthetic, unverified, mismatched or blocked input cannot display dose, daily exposure or administration quantities in the results view or enable printing. A software success does not constitute clinical approval.
- Session integrity checks are not a secure server, persistent audit store, authentication system or prescribing licence. See [release prerequisites](docs/M8-audit.md).

## Safety

This foundation is not a substitute for clinical judgement. Any future calculation or medication information must be based on independently verified protocols and reviewed by qualified medical practitioners before use.
