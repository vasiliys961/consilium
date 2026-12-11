# Case isolation, portable files and interface languages — 2026-12-02

Scope: the running Consilium Preview at `/Users/maxmobiles.ru/Documents/Consilium-Preview`, port 3207. The old `cosiliim` snapshot is not the application source. Existing unrelated changes, credentials, the personal library and stored case contents are preserved.

## Result

- A closed or trashed case cannot be modified by a late module result, an old autosave or another tab. The final lifecycle check runs inside the IndexedDB write transaction; available browser locks also serialize case writes across tabs.
- Case lifecycle events carry only a local identifier and status. Bound module tabs detach after closure or trash, and recheck when focused. Pending case handoffs and case-specific phone sessions are cleared. Closed histories remain available in the case list.
- General module navigation no longer inherits a displayed case automatically. Case-specific actions retain their explicit owner.
- Library selections carry a case owner and reset on a case change. Radiology starts a new viewer session when switching away from a selected case and cannot retarget the prior case's files or report.
- Standalone workstation questions do not inherit the previous model discussion by default. Continuing that discussion is an explicit choice. “Start a clean session” preserves saved case work, clears pending transfers, removes case links and reloads the current tool without its old in-memory material.
- New `.doctor-opus-case` downloads contain the complete single-case record without a password. Original encrypted files can still be imported with their original password. Duplicate IDs never overwrite a stored case. Optional browser-vault encryption is unchanged.
- Interface catalogs were completed across all ten supported languages. Static UI text was translated through OpenRouter without patient data. Visible file selectors use application-language captions. Notifications, guideline specialties, workstation labels and Copilot routes use the selected language without bilingual duplication. The integrated translator receives the station's interface language. Standalone source applications outside Preview are unchanged.

## Verification

Focused automated checks cover inactive-case writes, late results, password-free roundtrips, legacy encrypted archives, collisions, independent questions, pending transfers, editor persistence, module returns and interface catalogs. TypeScript was checked in an isolated source copy.

The full offline suite already had failing tests before this work, including outdated council/UI assertions, medication-review mocks, review attestation and prior-consilium context expectations. They are recorded in `/private/tmp/doctor-opus-case-baseline-tests.log`. The final full run is in `/private/tmp/doctor-opus-case-final-tests.log`; focused acceptance is in `/private/tmp/doctor-opus-case-acceptance-tests.log`. These engineering checks do not establish clinical accuracy.

No clinical inference, merge, deployment, key replacement or deletion of the personal library was performed. Live verification in the in-app browser confirmed an empty standalone workstation, French photo/QR/file controls, closure of a synthetic case, and the status “Case file is ready. No password required.” after export. Moving the synthetic case to trash removed its case URL and excluded it from active destinations. The synthetic test case was left in recoverable trash. Native Safari automation timed out; its existing tab must reload the updated app. A browser download-event wait failed, so only successful file preparation and its download link were observed, not the final filesystem download path. No inference was launched.

Final focused acceptance: 56 tests passed, TypeScript passed. Full-suite historical failures remain outside this change.

## Follow-up: library subject relevance

The later report showed automatic results for a Russian tularemia-treatment query that included an HCV treatment page, an ECG atlas image and a contents page. This was a separate retrieval defect: treatment/therapy keyword expansion dominated an untranslated clinical subject, and visual retrieval was seeded with the already incorrect top text hits.

The search now requires clinical-subject matches, supports Russian/English tularemia and organism synonyms, excludes navigation pages and keeps unknown multiword subjects together. Generic task words alone cannot authorize an excerpt. The explicit current question owns the subject even when case context is supplied. Visual candidates are checked against page text before CLIP ranking, and visual queries no longer inherit unrelated retrieved text. Dense-page subject entries survive text limits; original PDF page images are included when available. Clearly unrelated text is rejected before a book-answer provider request.

Validation: 30 library/RAG tests passed and TypeScript passed. A local Sanford CSV text extraction produced five subject-matching results across 916 test chunks and no ECG results, without model requests. Its generated block anchors are not original PDF page numbers. Existing book data and indexes are unchanged; reindexing is not required for this fix. The attached report is evidence of the original defect, not evidence that the earlier case-isolation fix addressed retrieval.


## Follow-up: general clinical subject search

The fixed synonym catalog alone was insufficient for arbitrary diseases and procedures, especially a Russian question against an English book. The explicit **Answer from book** action now uses one bounded OpenRouter request to identify the stated subject and its original-language/English synonyms. This is query interpretation, not a medical answer or external literature search. Only the locally de-identified current question is sent to this step; no case context, patient files or book pages are included. A separate physician review still precedes sending the selected pages for the grounded answer. The UI discloses both paid steps in all ten interface languages. Typing and the initial preview do not trigger provider requests.

The returned search plan supports arbitrary subjects without adding diseases to a catalog. Its HMAC binds it to the exact approved question, and the answer endpoint rejects a substituted plan. Subject matching normalizes Latin accents and punctuation and supports phrases in Chinese/Japanese source text. Local semantic candidates can be considered before literal matching, subject to conservative absolute-score and corpus-contrast checks. Once an interpreted subject is available, a high semantic score cannot admit a page lacking that subject. Generic treatment words and ECG images cannot replace the requested topic. No matching source means no automatically selected excerpts; the answer model remains instructed to report insufficient evidence rather than supply recommendations from memory. Changing the question hides the previous answer.

Validation: 37 library/RAG tests passed and TypeScript passed. Mocked cases cover aspergillosis, Guillain–Barré syndrome, cat-scratch disease, lupus, multiple sclerosis, lumbar puncture and ACE-inhibitor cough, including unrelated hepatitis/ECG distractors, absent topics, accented names, non-spaced source text, semantic-only candidates, query-bound signatures and no planner retry. An offline run of the existing multilingual embedding model also showed why semantic similarity alone is insufficient: lupus could rank below an unrelated topic. The thresholds are engineering safeguards, not validated clinical relevance guarantees. No real OpenRouter query-planning or clinical-answer request was executed for these checks. Existing book originals and indexes were not rewritten.
