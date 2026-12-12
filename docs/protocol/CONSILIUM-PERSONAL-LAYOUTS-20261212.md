# Personal protocol layouts — 12 December 2026

Branch `chatgpt/protocol-personal-layouts-20261212`, based on the independently reviewed case-materials stage (`070baca`). This develops the Global editor's editable document-structure idea using Consilium's existing extended editor and vault. The native RU/Global editors remain available and unchanged.

## Physician workflow

Open Extended protocol → My document layouts. Rename a section or move it up/down; enter a structure name and Save layout. Apply the saved structure explicitly in another document of the same kind/language. Restore standard headings and order is a local action. The controls are available in ten UI languages and all fourteen extended document kinds.

A personal layout contains only name, kind, locale, and canonical section IDs/headings. It contains no section text, patient notes, transcript, source IDs or template medical examples. Saving under an existing name updates that layout. The existing vault provides optional encryption and compare-and-swap; concurrent saves merge rather than overwrite another tab. Limit16 layouts per kind/language; unknown/damaged collections fail without replacement.

Applying a structure preserves every section's text, source IDs, source snapshot and document identity. No section can be dropped, duplicated or borrowed from another document kind/language. Clearing a heading keeps the editor visible and recoverable; the invalid structure cannot be saved until corrected. Legacy partial documents remain editable in the ordinary editor and are never silently expanded or discarded.

## Generation and saved documents

Generation still uses the same source-review action, prompts, strict response parser, API, model selection and no-retry policy. Only after a validated successful response is received, its new text and evidence IDs are placed in the current document's chosen order/headings by canonical ID. Old physician text is archived using the existing previous-version mechanism. Cancellation/failure never applies a new document.

Reading or updating a reusable layout never automatically changes a saved document. The document owns its own heading/order snapshot. Case save/reopen, export and restoring an old version use that document, not the latest template. Source references remain bound to that version's document.sourceSnapshot; inserting a new first line in current notes cannot rebind old N1. If the document has no snapshot, current notes are not substituted. Removing/qualifying old evidence links after manual editing of clinical prose remains a separate follow-up.

## Verification

Eight new offline tests plus seven existing protocol tests passed. They exercise14 kinds×10 languages, exact text/unit/source-ID preservation, invalid/cross-kind structures, blank-heading recovery, concurrent storage, capacity/schema failures without eviction, save/reopen/export, mocked successful generation/version restoration, and absence of medical text in reusable layouts. Full station suite1697/1697 and TypeScript passed.

The model result in the regeneration test is explicitly a fixture; no paid model or physical microphone was used. No clinical validation is established. Production build/browser acceptance is recorded after the actual run; existing accepted3207/3247 and their data/keys are unchanged.
