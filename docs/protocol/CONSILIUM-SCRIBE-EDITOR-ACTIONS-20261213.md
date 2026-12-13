# Two note editors and explicit final wording — 13 December 2026

Owner request: put the left generation action below the notes/dictation, keep the right document editable/exportable, allow a final wording pass after additions on the right, include separately stored local patient fields in downloaded documents, and align both editors horizontally on desktop while retaining narrow-screen stacking. Runtime changes: `9ac7432`, with fresh-practice template initialization fixed in `a773894`, in draft PR132.

## Changes

- Country, personal template, formatting model, uploads, practice preferences and Word/form settings now occupy a shared full-width block above the editors. On a wide screen its primary selectors share one row and the auxiliary settings use both halves of the available width.
- The two textareas start at the same vertical position and use the same desktop height. The left “Format draft” / “Update from notes” action is below the input and existing dictation control. The separate template-acceptance action also sits there. There is no automatic model invocation on typing. The reason for a disabled model action is visible beside it when this runtime has no model configuration.
- The right editor remains directly editable, with DOCX, TXT, print, share and local save below it. New “Prepare final wording” explicitly submits **only the current right document**, including physician additions, through the same exact-text privacy review and OpenRouter formatter. It does not silently reintroduce the older left notes or hidden transcript. Separate local patient fields are excluded. The formatter is instructed to preserve negatives/numbers/uncertainty and labelled clinical proposals, and not turn a proposal into the physician's decision or a signature.
- A final wording response is first shown as a reviewable proposal. Apply replaces the right text and saves its previous version; Cancel retains both editors. The prior left-formatting baseline and source fingerprint remain independent so that a later left-note update cannot silently discard manually supplied right-side facts. Existing conservative merge/conflict review remains in place.
- Local patient fields already fed the shared export text. The UI now states visibly that populated name/birth date/local record number are included in downloads, print and shared text. They remain absent from formatting/clinical/final-revision sources. No dictation or original RU/Global logic was changed.

## Verification

- Focused final/update/DOCX tests:12/12 passed. Full suite:1769/1769 passed, zero skips. TypeScript passed. A pre-existing nullable OOXML test-read assertion was tightened so type checking also verifies the new DOCX regression; application export behavior was unchanged by that assertion.
- Actual browser used a temporary author-created page labelled **SYNTHETIC UI TEST ONLY / NO MODEL / NO REAL PATIENT**. It injected explicit synthetic formatter responses into the real editor. The visible call counter remained0 after typing and became1 only after the left button and exact privacy confirmation.
- At a1440×1000 viewport, the textarea rectangles were left(x35,y867.59375,w659,h560) and right(x746,y867.59375,w659,h560). Shared settings spanned1404px and ended above the editors. The left action was below its text/dictation at(x35,y1589.59375). At420×900 the fields had the same x23,w374,h420 and successive y1413.09375 /2228.890625. This verifies responsive stacking, not physical iPhone/Android behavior. The temporary viewport override was reset.
- A synthetic manually edited right document received an additionalBP120/80 fact. The exact final-revision review contained that fact, omitted the older left-only prose and all three local patient fields. Cancelling the privacy dialog retained the exact right text. Receiving a synthetic final proposal also kept the current text until Apply; declining it retained the manual text. Applying a later proposal retained the left notes, produced the synthetic final text and saved one preceding local version.
- Reload and a separately opened ordinary editor restored the final document, left notes and preceding version. No synthetic model injection exists in the ordinary route.
- The browser actually downloaded a TXT and a DOCX through their normal buttons. Both files were inspected: they contained the synthetic final wording, BP120/80, local name, birth date and local record number. The Word check inspected `word/document.xml`; no physical printing or Microsoft Word visual-layout acceptance is claimed. Share uses the same export text; no external message was sent.
- The disposable note `f9400e11-2222-4333-a444-1234567890ab` was moved through the product's normal recoverable Trash. Existing notes were retained. Temporary fixture source and generated route types were removed before production build.

## Boundaries

The separate3257 profile still has no configured OpenRouter key. All new model responses above were explicitly synthetic; no paid model, microphone or live clinical-quality acceptance is claimed. The earlier automatic-review rejection of transferring the3207 key was not bypassed. The production page retains its no-model message/disabled model actions; local edits and exports remain available.

Read-only accepted baselines remained unchanged: main Preview3207 at`ab00c3f`,321 status entries, statusSHA256`bc9716e216765e952127939a36fe47a379f166a408880726aa08715ff523cc6b`; accepted3247 at`37ffc6b`, clean. No main merge, deploy, payment changes or physical-device testing.

The shared-settings pass also exposed an unused personal-template read in fresh-note initialization. `a773894` now uses that matching practice template/form/source metadata when no existing note/archive is being reopened; stored notes keep their own state. TypeScript and the full regression were repeated for the delivered code. This small initialization correction was inspected/type-checked; no additional browser acceptance of an actual institution’s custom form is claimed.

## Completed-example heading correction

Avdey's follow-up review found that arbitrary text before a colon could still be retained as a custom heading, potentially carrying an old diagnosis. `024f926` replaces that inference with recognized clinical section names from the10-language catalog and a small clinical-heading synonym list. Unknown example headings are omitted; if none are recognized, a blank type-specific structure is offered. The full custom-heading/Word-layout path remains the explicitly selected empty personal template, not a completed patient example. UI help now explains that distinction.

The existing synthetic DOCX regression was strengthened with distinct body/table markers **before** a colon followed by an old diagnosis. None survives the extracted structure, exact reviewed source or exported parts. The prior header/footer and separate true-blank checks remain.15 related tests and TypeScript passed before the final full-suite/build run. This closes the specific unsafe prefix inference; it is not a certification that arbitrary imported documents are automatically de-identified.

## Delivered production runtime

Production source **`024f926`**, build **`ap9lQGmDUVganMdNUrMfJ`**, is running on3257 from `.next-simple-notes-final` through `npm run start:protocol`. Final full regression:1769/1769 passed; TypeScript and production build passed. Only the owned3257 dev processes were stopped for the switch. InitialRU/CL and referralEN/BR returnedHTTP200; the removed final-layout QA route returnedHTTP404; main3207 `/workspace` remainedHTTP200.

The existing delivery tab was reloaded and the actual production editor inspected: shared settings above the editors, left action below dictation, right final-wording action, export explanation and the genuine no-model status were present. At the narrow in-app-browser width the editors stacked vertically, as requested; the desktop alignment was checked at1440px earlier in the same code pass. The normal production route contains no synthetic callback and no temporary viewport override remains. Existing reference tabs were retained.

## OpenRouter runtime restored after explicit owner authorization

The owner explicitly authorized using the existing main-station OpenRouter key **only in memory of the3257 runtime**, without copying it into files. The previous no-transfer boundary was not treated as waived by implication: this specific exception was requested and received before reading the credential. The existing key was passed only through the environment of the3257 npm/Next process. No secret value was printed, committed or written to a configuration file; no source code, main3207 service or user storage was replaced. Source/build remain024f926 /ap9lQGmDUVganMdNUrMfJ.

The user's existing editor was reloaded. Its left input was compared before/after without recording that user text in this report: it was identical, and “Format draft” was enabled. The no-model notice was absent. The user's notes were not submitted to a model by this check.

One separate normal-production UI request used wholly synthetic supplied findings and **real** OpenRouter `anthropic/claude-haiku-5.5`, after the normal exact-text privacy confirmation. This was not a fixture callback. The returned right document preserved cough since yesterday, unmeasured temperature, BP120/80, unformulated diagnosis and review in3 days. It did not add normal temperature, a new diagnosis or treatment. Reported request duration in the app:1.7s. The UI displayed actual OpenRouter usage charge rounded to6 decimal places: **$0.000252**; this was not an estimated-cost label. These facts establish one real formatting route, not general clinical quality or live guideline/Sonar acceptance.

The disposable request used note`a0500e11-2222-4333-a444-1234567890ab`, named SYNTHETIC Haiku connection test, then moved through the product's recoverable Trash. The original user's page remained enabled and its left text unchanged. The credential remains scoped to this running instance; it is not persisted in this checkout.
