# Protocol text without Markdown markers — 13 December 2026

Owner reported literal headings and emphasis markers in the editable document after Sonnet suggestions. Runtime source: **6a7a625**, production build **tiNKlJ-wEZ8b-HYyjZgL0**, separate port3257; draft PR132.

## Delivered behavior

Clinical suggestions and formatter JSON text now enter the protocol as ordinary text. The prompt also requests ordinary document headings and paragraphs. A deterministic local conversion removes presentation hashes, paired emphasis and code markers, and makes Markdown source links readable while retaining their full URLs and citation numbers. It preserves negatives, doses, comparison signs, genetic allele stars and arithmetic. The raw clinical reply remains in provenance; pre-existing physician text is not silently rewritten on insertion.

DOCX, TXT, print and share use the same conversion, including documents received before this fix. Separate local patient fields are appended afterwards and are not normalized as document markup. Existing documents are not rewritten merely by opening them.

For an existing right-hand document containing markup, **Убрать разметку / Remove markup** appears beside its actions. It operates locally, saves the previous version and retains left notes and source metadata. No model is invoked. The action is localized in all10 supported languages. It disappears when no cleanup is necessary.

## Actual checks

- Full suite1773/1773 passed, zero skips; TypeScript and production build passed. Four new synthetic tests cover normalization, medical/math/URL preservation and bounded malformed inputs, clinical insertion/idempotence/provenance, recoverable local cleanup, real OOXML content and exactly one synthetic formatter call.
- Ordinary production UI, without an injected model: a new synthetic right-hand document contained a Markdown heading, bold medication label, negative statement,5mg,SpO2 comparison,HLA allele star, multiplication, citation and a source URL with parentheses. TXT and DOCX were downloaded **before** local cleanup. Both actual files were inspected and contained ordinary text, the negative statement, values, signs, allele star, arithmetic, citation and complete URL, without heading hashes or bold markers.
- Clicking Убрать разметку produced plain editable text and one preceding local version. Reload retained the cleaned document. Expanding previous versions showed the original exact Markdown text and the normal restore action. The left offered template was not accepted or sent to a model. The disposable note b1600e11-2222-4333-a444-1234567890ab was moved into recoverable Trash through the UI.
- Production3257 protocol page and main3207 workspace both returnedHTTP200 after the switch. No production build assets were overwritten while in use: the new build used the inactive .next-simple-notes directory, then only the owned3257 process was replaced through npm run start:protocol.

No new real model call was needed for this formatting fix. One real Haiku5.5 formatting request passed in the preceding stage, as recorded in CONSILIUM-SCRIBE-EDITOR-ACTIONS-20261213.md; this stage does not claim a fresh live Sonnet/Sonar or broad clinical-quality acceptance. Share/print use the tested export-text function; no external message or physical print was produced. No microphone or physical-device acceptance is claimed.

The existing explicit owner authorization for the main-station OpenRouter key in3257 process memory was retained during restart. No secret was written to a file or printed. Main3207, accepted camera3247, user data, billing and deployed services were not modified; no main merge occurred. User Safari storage was not edited by the in-app-browser synthetic test. Refresh the user's existing Safari page to load the new action.
