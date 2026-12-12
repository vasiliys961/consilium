# Source cards and batch return — 12 December 2026

Runtime commits: `aa65daa`, `7be4e6b`. Branch: `chatgpt/source-cards-20261212`, based on the accepted personal-layout branch. Only the source/case workflow changes in this stage; protocol generation and editors remain unchanged.

## Physician workflow

Open publications or guidelines from a case, choose several sources, inspect the abstracts and choose what to attach for each publication. One action returns the complete selection to the original case. Search and personal link collection also work independently; selecting a destination or explicitly creating a case does not discard the selected sources.

Each choice stores its exact public metadata/text snapshot in the existing local vault. Reloading restores the selected items even though search results themselves are transient. The selected-items tray also lets the physician change link versus abstract after reload. Merely selecting an item sends nothing to a model. An abstract is the default content only when actual abstract text exists; the physician can choose link only. Full-text availability is a link, not proof of reading the document.

Case cards distinguish link only, attached abstract, book excerpt, attached document and saved AI summary. Titles, known years and source/page links stay visible. A missing year remains unknown. Attached text can be inspected locally; the existing inclusion checkbox controls the next analysis. The case's material count includes link-only cards.

The referenced-in-answer badge requires the current exact material version, actual matching attached passage text and an explicit unheld statement pointing to that citation in a saved answer. Retrieved metadata alone cannot earn that badge. This is provenance, not a claim that the source is clinically verified.

## Persistence and limits

At most 32 publications in one transfer. All entries are validated and written together under the existing serialized case write; a closed case or capacity failure cannot leave a partially transferred batch. Repeated transfers do not duplicate notes or content. Reattaching the same abstract preserves a physician's previous exclusion from analysis. Adding an abstract after a link retains the earlier provenance record and shows one source card.

Link-only choices never copy the available abstract into case notes or metadata. Per-case and standalone source-selection drafts have separate versioned vault keys. Concurrent draft changes use the vault revision check rather than silent replacement. Unknown draft versions are not overwritten.

## Verification

- Focused source/reference tests: 18 passed. Includes atomic capacity failure, closed-case rejection, content privacy, repeated transfer, exclusion, link-to-abstract upgrade, exact-version citation badges, local snapshot persistence and all ten interface languages.
- Root tests: 1705 passed, zero failed, including the final metadata correction. Final TypeScript and 18 focused checks passed after the snapshot-metadata correction.
- Initial production build passed (`MBPngkMJ4C3BmkwEoob5W`). Final build for `7be4e6b` passed (`ILbKhxwF_4F-mZA2-vW6r`) and is running on 3257 from `.next-source-cards-final`. Next added its generated type include to tsconfig; the build directory is ignored. Existing autoprefixer flex-end advice remains a warning.
- Browser: case `9be55302-4d4f-4d82-9011-228156bb3749` retained original context/question, accepted three selected sources in one return (1 click / 2.060 s), retained cards after Back/Forward and reload, and stayed at three cards after repeating a two-source transfer.
- Browser: standalone selected two sources, restored both after reload, kept transfer disabled without a destination, then explicitly created case `32fbfe07-1eef-4945-b95d-0acf4752cba1` and returned both selections without losing them.
- Live public search: PubMed returned 12 records for `pneumonia guideline 2019 ATS IDSA`. Two broad Europe PMC searches timed out/unavailable; the UI disclosed failure without discarding selection. A precise Europe PMC query `EXT_ID:32858009 AND SRC:MED` succeeded and returned a real 1635-character abstract. This is a critical appraisal, not the guideline itself; the card does not relabel it as a guideline.
- Browser: switched link/abstract content, restored the chosen abstract after reload, transferred abstract plus link in 1 click / 1.079 s, and compared the attached text with the selected snapshot: exact equality. Link-to-abstract upgrade kept three cards. Local preview showed the attached text; the inclusion checkbox excluded it from the next analysis.
- Browser: all ten case-card interface languages checked, no Cyrillic in controls outside RU (original source titles excluded); RU restored. Final build browser pass confirmed Europe PMC metadata belongs to the attached abstract, localized personal-link labels, and link/abstract switching in the restored selection tray.
- Model wait: zero; no new model calls or clinical stub response. Public-search waiting is separate from local return timing. No actual new clinical answer/citation badge generated; exact-version badge rules are covered by offline tests.

The actual case button opened a separate source tab with case/returnCase/lookup. Saving navigated that tab directly to the same case discussion, as the existing module contract specifies; the original case tab also stayed open. The returned view retained three cards, exact abstract text and the previously unchecked inclusion flag. The opening/last popup-return timing spans tool calls and is not credited as a precise latency measurement. General Europe PMC search returned 15 records in this later pass; a precise PMID lookup also failed once and succeeded on explicit manual retry, confirming intermittent availability.

No new model calls, automatic full-text fetching, clinical image reading, billing or deployment. Existing public search APIs are reused. Source relevance and clinical interpretation are not validated by UI tests.

The earlier synthetic library case `de67aae7-ea7d-4a64-bb78-d9b17fd16a13` also rendered its existing 312-character book excerpt with the original document ID and PDF page 1 link. No reindexing or new RAG retrieval was performed in this check.

## Independent acceptance and open boundary

Avdey independently opened search from synthetic case `9be55302`, reattached two existing test links in one action and returned to the same case discussion. He confirmed exactly three cards, abstract separate from links and the abstract inclusion checkbox still unchecked. No model call.

He also identified an existing limitation outside publication snapshot selection: `newCaseReferences` still compares non-library reference sources by URL. Distinct excerpts from one article in an automatically retrieved batch are therefore **not accepted** by this stage. Book passages use document/chunk identity, but that does not prove the same-article reference-excerpt route. Preserve this as a separate follow-up; do not describe the source-card release as fixing every multi-excerpt path.
