# Native editor, exports and module-return errors · 21 November 2026

## Implemented

Embedded RU and Global editors now hand DOCX/print requests to the existing parent workstation. DOCX uses the native HTTP attachment endpoint rather than a short-lived client blob. Print opens a local, text-only parent preview instead of requiring a child popup. Standalone original applications outside this workspace are unchanged; copied standalone editors keep their existing export fallback.

The bridge accepts only its existing trusted iframe source/origin/session. The additional parser validates export kind, exact document language, nonempty current text, length bound and rejects error strings. It accepts no external URL or HTML instruction. The print surface uses escaped React text, Arabic RTL, A4 print CSS and translated controls. Neither export nor print saves or signs a medical decision, calls a model, changes the analysis or translates the text.

Global EN export and its supported other languages share the mechanism. Added localized print controls and download-failure messages. The parent save confirmation now uses an existing translated key rather than leaking the longer Russian notification into English.

DOCX includes an explicit East Asian font and Chinese language metadata. Renderer QA also needed a local fontconfig profile exposing the machine's already-installed CJK fonts; no system fonts or global configuration were installed/changed.

## Browser evidence

- RU: edited the existing explicitly synthetic Transfer acceptance native note, appended `SYNTHETIC EDIT ACCEPTANCE 2026-11-21`, saved it through the child bridge, then reopened it from the same case. The edit was present and earlier note records remained visible. New document ID: 39c2aa7f-254e-4015-a1e3-95a0ddc1affb.
- RU DOCX: the repaired HTTP route produced an actual browser download at `/Users/maxmobiles.ru/Downloads/clinical-note (3).docx`. Its OOXML contains the exact edit marker. Both rendered pages and the derived PDF were visually inspected; the marker and ending text remain present without clipping.
- EN: imported one clearly labeled, password-encrypted synthetic multilingual QA case (no patient, no analysis calls), opened its English Global note, edited the SOAP field and saved it into that exact case. Reopening showed `BROWSER_EN_EDIT_2026-11-21`.
- EN download-event automation was unreliable/slow. It must not be described as an independently captured second browser download. The actual edited English payload was separately submitted to the real local HTTP export endpoint, which returned DOCX successfully. Its OOXML and rendered PDF preserve the browser edit marker.
- AR: opened the saved Arabic Global note. Arabic controls and content appeared; the print preview had `dir=rtl` and Arabic labels. This does not translate or reinterpret the note.
- Restored the workspace interface to Russian after language checks. One labeled QA case remains for review: 55cbe748-8e1f-46c4-9951-21b979304719. Other user cases were not used or edited.

## Document evidence

Generated deterministic DOCX fixtures for all 11 language codes recognized by the protocol layer, including the extra Global Malay locale. No model-generated text was needed. Automated checks verify language identity, Unicode preservation, XML escaping and RTL only where requested. The main workspace still exposes its existing ten interface languages.

Visually inspected rendered RU (two actual downloaded pages), EN (including actual HTTP output with the browser edit), AR, HI and ZH-CN. Initial Chinese rendering lost glyphs in the bundled font environment; after explicit CJK metadata and a task-local fontconfig profile, the Chinese title/body and mixed unit line rendered and extracted correctly. This is local render evidence, not a claim about every printer or font installation.

QA artifacts: `/private/tmp/consilium-native-export-qa/`. The synthetic archive password is a public QA fixture string, not a user password. `verification.json` records hashes of the two actual export-output DOCX files and their retained edit markers. Rendered PDFs are QA conversions of the DOCX files, not evidence that the browser's operating-system Save-to-PDF dialog was completed.

## Error and return coverage

Verified wrong session, wrong language, unsupported kind, empty/oversized/error payload refusal; existing native return tests preserve case source, material identity and physician decisions, reject closed/missing cases, and keep prior revisions. Module/commit tests cover mismatched source files, independent original cases, concurrent returns, and local-write failure without pretending a result was stored. No paid LLM/STT requests were run.

The offline native-app gateway fixture must run in its ordinary mocked test harness. Preloading the application's OpenRouter-only runtime intentionally changes that old standalone fallback fixture's expected provider list; its failure under that altered harness is not a runtime export defect. Normal `npm test` uses mock transports and passes; real application/integration servers retain their OpenRouter-only preload.

## Remaining limits

The print preview is verified, but completion of the operating-system print/Save-to-PDF dialog could not be established through in-app-browser automation. No physical print was submitted. Actual browser downloads were individually observed for RU; EN has HTTP endpoint + file/render evidence. Other protocol language exports have shared-code/fixture evidence; their entire native browser click path has not each been repeated. This does not validate clinical content, diagnosis, treatment or translation quality.
