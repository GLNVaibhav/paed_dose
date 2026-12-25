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
