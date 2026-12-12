# Compact case medication review — 22 November 2026

- Removed the expanded local interaction form and FDA label search from the initial clinical context.
- One collapsed case medication panel is shared across context and analysis. It remains mounted on tab changes and is keyed by case ID, preserving in-progress fields without transferring them between patients.
- The existing saved currentMedications field remains the canonical physician list. Its caseContext/caseAnalysisInput inclusion and existing analysis-result persistence are unchanged.
- Explicit RU/EN medication headings produce candidates only; the physician must confirm them. Arbitrary prose is not classified as current therapy by the local parser. Unstructured text and attached materials remain available to the normal clinical analysis.
- Prescription review now requests assessment of the whole case, discrepancy reconciliation and current/proposed/stopped separation. A separate confirmed list is not required when the case has narrative or materials. No automatic model calls were added.
- Each regimen in the latest structured report can be selected independently; its proposed medications and explicit stoppedMedications are transferred together. Alternatives are never merged.
- Free local rules still run; actual alerts remain visible inside the opened medication panel, coverage details are collapsed. No-match remains explicitly inconclusive.
- Drug instructions are collapsed and can be prefilled from an individual saved medication. Search still requires an explicit click. Existing selected labels are preserved in the case.
- Added local UI strings in all 10 supported interface languages. OpenRouter routing and standalone drug module remain unchanged.

Validation: final TypeScript and all 1443 offline tests (including 3 new candidate/confirmation tests) passed. git diff --check passed. Browser synthetic-only case a0670611-5b84-4d4a-8155-90d59493791e confirms collapsed initial panel, explicit candidate confirmation, shared current list, and proposed-text continuity across tabs. No paid LLM calls. Provider/clinical accuracy is not inferred from these UI checks.

Final browser verification: confirmed medication list survived reload; clicking an individual medication prefilled the instruction query without starting an external search. Screenshot: /private/tmp/consilium-case-medication-panel-20261122.png. Proposed/other unsubmitted review fields remain in-memory drafts; the confirmed current list and completed analyses use existing case persistence. No clinical model run was performed.
