# Calculator catalog and literature sources — 23 November 2026

Implemented in Consilium-Preview on port 3207. The obsolete cosiliim snapshot and original standalone apps were not modified. No credentials or user storage were migrated. No LLM calls are used by these tools.

## Catalog provenance and coverage

Original: vasiliys961/doctor-opus-global, public/calculators/index.html, blob e24380ed63819d09301c9796ac75129bb3f7923d. Its actual database contains 69 entries. Safe metadata was extracted into integrations/calculators/upstream-catalog.json; original executable calculator code and CDN scripts are not loaded.

Every original ID maps exactly once. Total 72 entries: 69 original + BSA Mosteller, CRB-65 and CHA2DS2-VA. 70 local calculations; Gupta MICA and ASCVD link to full external models with explicit clinician-reviewed result entry. No patient values are automatically transmitted to these external forms. Neither inherited simplified surrogate was retained as a validated model.

The catalog is grouped into 13 specialty/general sections and has specialty counts, a filter and a search across names and categories. Switching calculators preserves their separate in-page drafts. Result notes save original inputs, units, formula, version, source and timestamp into a selected active case. Missing fields never default to zero. Existing user history is preserved. Formula version: 2026-11-23.1.

Restored full PHQ-9, GAD-7, NIHSS, CIWA-Ar, Ballard, SOFA, APACHE II and P-POSSUM components. APACHE/POSSUM and some other scoring instruments intentionally require clinician-assigned points from their complete source tables. MMSE aggregates supplied domain scores without copying its test questions. Waterlow retains the original pediatric weight-for-height calculation and is not labeled a pressure-ulcer scale. GRACE is the admission points model, not GRACE 2.0; MELD is the classical model, not MELD 3.0. Their precise scope is displayed.

Corrected source issues including PE Wells alternative-diagnosis sign, GRACE point table, missing PSI criteria, free-water units, steroid equivalence, CDC 2022 MME units/factors, and misleading sodium correction speed labels. Ballard uses official maturity table anchors/brackets instead of pretending an interpolated value is exact. Trauma algorithms require eligibility and include the full branches. QTc refuses nonpositive corrected results.

These are engineering and formula checks, not prospective clinical validation. Translations of newly restored detailed instruments remain predominantly English, as in the original source. They require appropriate translated source instruments and clinician interpretation.

## Sources and collection

Direct public API queries to PubMed, Europe PMC, arXiv and DOAJ run concurrently with timeouts, partial-error reporting, metadata normalization and DOI/PMID deduplication. No model or provider keys. Query is an explicitly entered topic, never automatically taken from a case. arXiv results are marked preprints; malformed XML/DTD/error feeds fail visibly. Links are rendered as text/HTTPS anchors, not HTML.

The personal collection is versioned local browser storage with removal/undo and JSON export. Reference notes in cases explicitly say full text was not read. Full texts are not fetched or injected into clinical analysis. Source availability and search ranking depend on each public database; veterinary or other broad-topic results may appear. Wider-web search is a separate user-opened link.

## Verification

- TypeScript check passed.
- Full offline suite: 1474 tests passed; no failures.
- After the final QTc guard, targeted calculator suite: 17 tests passed. Final typecheck repeated.
- Automated coverage: all 69 mappings, all 70 local entries with bounded complete synthetic inputs, score maxima, representative published vectors, date/units/eligibility and input validation; source parsing/partial failures, URL validation and case-save idempotence.
- Real public search for “pleuritis”: 39 normalized results, no source failures. arXiv returned no matching entries for that query.
- Browser: 72 total, 13 groups, specialty filtering and full nine-item PHQ-9 verified. BMI 175 cm/70 kg = 22.86 saved into the named synthetic no-patient case. One PubMed link saved to collection, persisted after reload and saved into the same case. Both notes visible in case Dynamics after navigation.
- Existing radiology/web/next-env.d.ts change predates this work and is excluded.
