# PaedDose development audit and release plan

Scope: dev before M8, M1–M7, app routes, catalogue and registries, scripts, dependencies, tests and build configuration. Software audit, not clinical approval.

## Findings in priority order

* **Critical — eligibility.** M1 accepts an entered age over DOB, collapses all children under a month to “Newborn”, uses the device date and normalising JS date parser. No encounter or measured-weight provenance. M4/M5 accept unrelated ages and positive weights. Never estimate from the card.
* **Critical — release authority.** M6 accepts review text and a caller boolean; version, source set and actual medication are not bound to an authenticated clinician. M7 trusts supplied ACTIVE/result objects, can display blocked numeric output, and does not bind a safety check to the same inputs. No server identity or persistent audit service.
* **Critical — arithmetic.** M4 rounds the day independently of the administered doses; the sum can breach a maximum. Unknown bases fall through to fixed; non-finite limits, incomplete strength comparisons and changed splitting permissions can evade checks. Calculation IDs collide and inputs are not retained in full.
* **High — missing knowledge.** All 16 catalogue rows are placeholders without approved formulations, routes or references. Protocol templates are incomplete. No production safety rules, contraindication/interaction content or approved source set. M5 must retain independent weight/age, medication, protocol, route, calculation, allergy, rule and review checks. A software pass without reviewed clinical coverage is not clearance.
* **Medium — workflow.** Manual years/months, DOB conflict controls, derived preview and separate saved summary duplicate state. Age formatting and patient checks diverge. Catalogue selection props have no prescribing consumer. Selection can report SELECTED for an unverified entry. Results route has no encounter; category links all lead to the same empty calculator. References is a placeholder.
* **Maintenance.** Keep useful M1–M7 modules including separate M5 checks. No confirmed wholly unused runtime dependency; animation plugin is configured but has no evident utility consumers. Prefer removing dead selection plumbing and placeholder screens to deleting libraries blindly. Baseline lint/typecheck passed. 35 tests passed via Node's tsx loader; the tsx CLI uses IPC unavailable here and shell glob expansion is not portable.

## Extraction contract

One document identity (edition, author, original filename, SHA-256; no invented publication date).
One non-executable observation per medication × printed row × indication/age/phase alternative. Stable ID, catalogue ID, printed generic name, PDF page, case, locator, indication, age eligibility, basis, per-kg per-dose or daily amount, frequency, route, duration, single/daily limits, formulation, concentration or strength, contraindications, precautions, unresolved text and gaps. Null = not established, not “no limit”. Never backfill from adjacent rows, rounded cells, approximate age headings, brand, or a different product. No patient or executable protocol imports from the extraction layer.

## Ordered implementation and dependencies

1. Establish calendar/measurement model, one form and patient tests. Use IST encounter time, calendar DOB and completed years/months/days. Until clinical policy is provided, hold prior-calendar-day weights for review, not an assertion of clinical freshness.
2. Use the same validated evidence at M4 and M5. Compare raw and administered totals, enforce exact formulation and explicit policy, preserve attempt snapshots. Regression tests use software-only fixtures.
3. Map the reference separately. SOURCE_EXTRACTED → UNDER_CLINICAL_REVIEW → APPROVED (clinical) → ACTIVE. Source quality assessment, complete structured mapping, qualified independent review, authenticated release and medication verification are distinct dependencies. No client-issued approval.
4. Restrict calculator to released medication → indication → protocol → formulation → M4 → M5 → results. Keep review search separate. Test mixed/blocked contexts, then lint, typecheck, run full tests and production build.

Clinical release additionally needs independent source reconciliation, validated product labels, age/weight and rounding policy, complete safety datasets, authorised identities, durable audit and signed-off integration tests. Do not use this development workspace to prescribe.

## Findings after implementation

The software boundary is closed: **no active protocols, no verified production medicines, no approved safety-rule coverage**. The imported two-page quick reference is a secondary source of observations, not a clinical formulary, an Indian guideline endorsement or evidence of local product availability. All source-linked drafts remain pending and unsubmittable as supplied. No brand is treated as interchangeable. The five legacy research templates remain separate, including those outside this PDF.

### Catalogue reconciliation

`src/data/card-document.ts` identifies the actual supplied PDF by metadata, filename, edition and full SHA-256. Use the edition, not PDF creation time, for versioning. These are **PDF** page and printed case numbers, not pages reviewed in the full textbook. Obtain that edition separately before claiming review of a cited case. The app links each catalogue ID to observations under /references and a separate versioned protocol shell per observation under /protocols.

| Catalogue entry | PDF page | Printed cases | Observations | Review focus (not exhaustive) |
|---|---:|---|---:|---|
| Paracetamol | 1 | 15, 20 | 4 | Separate products and disease-specific exception; no borrowing of limits or schedule. |
| Ibuprofen | 1 | 15 | 1 | Reconcile exclusions, age boundary, schedule and indication. |
| Cetirizine | 1 | 82 | 4 | Age bands touch; some volumes are examples only. Older alternatives remain distinct. |
| Levocetirizine | 1 | 82 | 2 | Age bands only; verify earlier-band amount independently. |
| ORS | 1 | 51 | 3 | Plan B vs Plan A, fluid not mg, product reconstitution and stool-dependent schedule. |
| Zinc | 1 | 51 | 2 | Half-dose exception; do not infer base amount from columns. |
| Ondansetron | 1 | 51 | 1 | Single administration and product switch in final example; no inferred tablet policy. |
| Metronidazole | 1 | 53 | 1 | Confirm diagnostic condition, course, exclusions and source restrictions. |
| Albendazole | 1 | 62 | 2 | Overlapping age boundary, tablet division and repeat interval. |
| Iron preparations | 1 | 71 | 2 | Partial iron match: IFA only. Verify component, product and programme bands. |
| Amoxicillin | 2 | 38, 46, 47 | 3 | Separate indications and durations. Resolve otitis cross-reference and single vs daily caps. |
| Amoxicillin + Clavulanate | 2 | 47, 49 | 2 | Co-amoxiclav is a candidate mapping. Separate products; verify active component and non-substitution. |
| Azithromycin | 2 | 23, 24, 45 | 3 | Different illnesses, changes by treatment day and unresolved timing. |
| Cefixime | 2 | 23, 31 | 3 | Do not copy eligibility between rows. Verify duration and indication. |
| Salbutamol | 2 | 41 | 2 | Inhaler and nebulised regimens differ; example ranges are not administration rules. |
| Prednisolone | 2 | 41 | 3 | Age-specific ceilings lack a stated time basis; verify ranges, tablet selection and duration. |

Field coverage: number of observations with explicit text, out of 38. A populated field can contain an unresolved range or restriction, not necessarily a usable rule.

- indication: 34 populated, 4 missing.
- ageEligibility: 19 populated, 19 missing.
- doseBasis: 33 populated, 5 missing.
- perKgPerDose: 14 populated, 24 missing.
- perKgPerDay: 0 populated, 38 missing.
- otherAmount: 18 populated, 20 missing.
- frequency: 34 populated, 4 missing.
- route: 1 populated, 37 missing.
- duration: 13 populated, 25 missing.
- maximumSingleDose: 6 populated, 32 missing.
- maximumDailyDose: 1 populated, 37 missing.
- formulation: 13 populated, 25 missing.
- concentration: 27 populated, 11 missing.
- strength: 7 populated, 31 missing.
- contraindications: 1 populated, 37 missing.
- precautions: 13 populated, 25 missing.

The dose-card hash and all case numbers were checked against the two supplied pages. Extraction is a manual, review-only transcription of the instruction columns, including explicit exceptions. Approximate age headers, rounded example doses, product ads and the rest of the textbook were not turned into rules. No unlabelled mg/kg value was promoted to mg/kg/day. The sheet's non-specific adult ceiling and convenient rounding language cannot define a machine policy. No PDF-derived strengths or dose values entered production calculation records. The catalogue is the existing 16 medicines only; out-of-catalogue products are not mapped to a substitute.

### Select, calculate and review

* The unverified catalogue is for search and evidence inspection only. The calculator has one encounter and only lists independently released, verified, eligible choices. Selection is reset on edits; the legacy empty results URL redirects. The results summary hides dose, quantity and frequency unless the evaluation belongs to that exact in-session release. Synthetic active labels and a software success alone cannot unlock it.
* The detached calculation input, source IDs, timestamps and versioned policies are session data, not an immutable server audit store. Volume and tablet conversions require explicit compatible strength and splitting rules. No implicit rounding of repeated decimal conversions; no unit, weight or frequency defaults. Only supported mg-based exact regimens are representable. Schedule exceptions, episode-based instructions, fluid plans, titration and complex combinations need separate qualified review and model support, not a forced mapping.
* SOURCE_EXTRACTED is an immutable observation, linked to a pending draft. Reconcile missing fields against accepted, versioned primary sources. Submit the complete structured version for independent review. A clinically APPROVED version must have an exact qualified attestation for that content, evidence, linked sources, version and reviewer. ACTIVE also requires independent release authority and a verified matching product; the caller flag is ignored. The local registry is deliberately empty. The review forms are session-local tools, not a multi-user clinical service.

### Required before any patient use

1. A qualified Indian paediatric clinician and pharmacist should independently reconcile every observation, case, scope, component, indication, duration, contraindication, frequency, age/weight boundary, product/label, limit and rounding policy. Confirm the source edition, provenance and rights to use the reference. No clinical authority has approved these transcriptions.
2. Agree encounter timezone, month-end and leap-day convention, neonatal age in hours, corrected/premature age, measured weight evidence, review thresholds and freshness policy. Calendar DOB alone is insufficient for exact neonatal hours. Current age gates use completed months. Previous-day measurements are held at the date boundary in IST even if only minutes apart. This does not prove that a same-day historical encounter is current, or independently verify a physical weighing.
3. Supply independently validated contraindication, interaction, allergy, organ function and indication-specific safety coverage; unresolved records block. No rules, allergy history, approvals or formulations are fabricated. No clinician credentials, signed release service, authenticated revocation, protected persistent storage or durable decision log is provided. UI-only enforcement is not a security boundary.
4. Resolve privacy, regulatory and clinical governance, add authenticated signed releases with expiry and revocation, and run independent clinical acceptance, adverse-case and positive end-to-end release tests before deployment. No synthetic result is printable. Test arithmetic against approved golden cases outside production. Revalidate restored encounters; never use real patient identifiers in this build.

### Reproduction

Use Node 24, pnpm with the committed lockfile, then run the test, lint, typecheck and production build commands in the README. Unit tests exercise clinical arithmetic using isolated engineering fixtures only. The blocked production path is tested; a real positive release path cannot be exercised without the evidence above. Clinical approval and deployment are not part of the build.
