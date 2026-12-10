# CONSILIUM-UX-01

Starting point: active Preview at 3207, branch `chatgpt/codex-preserve-workstation-w5-w6-20261120`, HEAD `ab00c3f` with uncommitted source changes. Source inventory matched checkpoint `2e92809` (including Radiology fix); no additional Preview files needed overlay. Working branch: `chatgpt/consilium-ux-01-20261210`. Keys and browser stores were not copied. Main/3107/deployment/payment remain outside scope.

Stage 1: task-first entry screen, independent tools, direct locale-bound RU/Global protocol entry without an edition picker. Protocol generation is unchanged. Ten-locale route test and root TypeScript passed. Browser acceptance is recorded in the stage report after installation.

Station work proceeded in the stages below. Future protocol template expansion is explicitly deferred.

Stage: consult files, material selection and return contracts. Unified explicit file menu (computer/phone), per-file read status and removal, selection before sending; question and unverified replies transfer separately with deduplicated material/events. Independent consult draft uses the existing local vault key; enabling password protection encrypts the draft. Studies and book excerpts have distinct controls; deselected inputs are excluded from the analysis payload. Guideline entry defaults to document/link search, with content discussion separate; saved report deep links retain the earlier editor. Case links carry returnCase and saving returns to saved-results. Browser history selection is restored on popstate. Related 13 tests and root TypeScript passed; browser/phone/file-picker and mixed-material acceptance follow installation.

Stage: separate help. Four task instructions and existing Copilot moved to /help; no empty video element is rendered. The approved video registry is empty until owner-approved assets are supplied. Existing STATION_HELP entries remain intact. No video recording or publication was initiated.

Acceptance correction: calculator reopen reproduced empty inputs while its saved case result remained intact. Added vault-backed drafts scoped to originating case or standalone mode, including stable result IDs and save state. Consult edits are queued immediately in order. Encrypted vault backup now carries independent drafts and encrypts pre-existing plaintext drafts during restore; existing local drafts are preserved on collision. Attached library excerpts remain visible outside the library picker. Removed the duplicate add-file control from the case question composer. Related storage/navigation/cleanup tests: 35 passed. Separate Radiology 502 single-reader regression: 21 passed, synthetic provider responses only, no live provider request.

Second acceptance correction: standalone Global protocol source text was visibly lost on reload. Added automatic local snapshots through the existing exact-origin/session bridge, with vault-backed per-case/edition/locale drafts and no prompt, template or generation change. Both native RU and Global bridge components push editor changes only after receiving their context. Snapshot parser rejects foreign sessions, malformed states and oversized content. Recoverable cleanup now backs up, clears and restores these new clinical drafts while preserving encryption metadata and newer local work. Root/RU/Global TypeScript passed; expanded related suite: 46 passed. General application/model controls are collapsed so they do not displace task entry cards; active training mode remains expanded.

## Browser acceptance on Preview 3207

- RU opens the existing RU editor on 3211; EN and Spanish open Global on 3212 with the requested interface language and no edition picker. Route assertions cover all ten interface locales; other native editor languages were not individually exercised. An initial Spanish startup failure cleared on later explicit opening; it is recorded as an integration startup issue, not a successful first attempt.
- Quick question opens without a case. A synthetic stored consultation with a clearly labelled STUB answer survives reload. Explicit transfer creates case `1389fe51-edf4-419a-bf04-29792c08dc30` (`SYNTHETIC UX-01 · consult handoff · STUB`): question, unverified reply event and selected TXT are separate. No model was called to produce that reply.
- Mixed-material case `0f45c846-5f7a-4cb9-afde-d6761e030243` (`SYNTHETIC UX-01 · ECG + antibiotic guide + link`) contains generated twelve-lead CSV, a bibliographic TXT excerpt for NICE NG15 (2015) and its public link. No clinical recommendation or actual guideline full text was imported. Opened local BMI from that case, calculated, saved and returned directly to the same ID and `#saved-results`. The materials and saved results survive reload, back/forward and reopening from the list. The second explicit calculation creates a second result; reload of the same result retains its ID and disables resaving it.
- Reproduced empty calculator inputs on reopen, fixed, then verified both numbers and result survive reload/back. Independent and case-bound forms retain separate drafts.
- Reproduced standalone Global text loss on reload, fixed, then verified synthetic source text survives reload in both RU and Spanish Global without creating a case. No generation/transcription request was made.
- Help shows four task guides, with Copilot under its own disclosure. No video element/block exists because the approved registry is empty. A screenshot at 560px width showed all three entry actions and the first independent tools after collapsing global application/model settings.
- Temporary fixture was removed. It populated only synthetic records through real local preparation/persistence helpers; it did not prove the native file chooser or physical phone route. Existing cases, keys and preferences were not cleared or replaced.

## Clicks and timing

Elapsed values below measure the browser-tool observation boundary on the running development server, including browser/tool overhead and possible compilation; they are not performance percentiles. Model wait was zero for every row.

| Route | Clicks | Observed elapsed |
| --- | --- | --- |
| Home → quick question | 1 | 2.544 s |
| Home → Spanish Global working editor | 1 | 6.973 s |
| Home → independent calculator | 1 | 7.883 s |
| Case → calculator | 2 including disclosure | Earlier observation bound 14.609 s included tool gaps and entering test values; no clean screen-only latency claim |
| Save calculator → same case/result | 1 | 2.816 s |
| Consult → new case | 2 including destination choice | 3.574 s after choosing new case; upper observation bound |

Earlier RU/EN editor observations were 13.851/19.798 s respectively, including multiple tool gaps; not comparable to the later single-call Spanish measurement. No before-change benchmark was captured.

## Validation and remaining boundaries

Root, RU and Global TypeScript passed. Related offline tests: 46/46 (case persistence, draft encryption/backup/order, cleanup/restore, case lifecycle, return, protocol snapshot validation, locale routes). Separate Radiology single-reader tests: 21/21, including the 502 subtype and no-retry regression. The original live provider response was unavailable and no paid image call was made. Prior full Radiology suite has documented baseline failures; this acceptance does not claim a green complete suite or clinical validation.

Physical phone transfer, microphone, native chooser for TXT/PDF/JPG/PNG, scanned-PDF end-to-end extraction and all instrument analyses to clinical results remain unverified. New deterministic controls use the English reference fallback where a reviewed translation is absent; full translated copy in every locale is not claimed. Verified document search is bibliographic and shows title/year (when available)/URL; link-only records are never represented as read content.

GitHub main remains `3bada5e`; chatgpt-dev observed at `9443e67`. Latest PR observed was Radiology #125, followed by older work. The Grok-title search matched old #94, not a newly delivered UX patch. No PR was merged. Active Preview remains on its original dirty branch/HEAD `ab00c3f`; only the inspected source-file diff was installed, with backups under `/private/tmp/consilium-ux-backup`. Development branch is `chatgpt/consilium-ux-01-20261210`.

## Avdey feedback

Read the actual agent-bridge replies after owner steering. Avdey independently reported case return and isolated calculator draft persistence, and identified three remaining issues: a transferred new question was not visible beside the preserved old question; Spanish showed English controls; training consult offered unavailable model choices. Added a prominent transferred-question section and direct anchor, an explicit use-for-next-analysis action, localized new controls/statuses in all supported catalogs, and a fixed Haiku training indicator including review actions. Related ten tests and root TypeScript passed before installing this correction. These changes do not treat Avdey’s reported live calls as calls performed by this Codex acceptance.

## Owner continuation: navigation and specialist model policy

Added a shared Home / Return to originating case navigation outside tools, with draft flushing before leaving. Origin uses returnCase independently of a changed save destination. Answer length now controls format only: clinical answers use the existing Sonnet ID; explicit deepening reviews use the existing Opus ID, with a local approximate OpenRouter cost shown before action. Training remains request-scoped Haiku. Root TypeScript and 11 specialist/model-mode tests passed with synthetic fetch responses; no paid call. Consult waits for draft restoration before enabling its form, preventing edits against an unhydrated empty draft. Browser verification of the latest correction was interrupted by the Mac/browser connection and is not claimed passed.

## Local Whisper pilot and complete new UI localization

Consultation now uses a lazy browser Worker with local multilingual Whisper tiny, local WASM, remote models disabled and no cloud fallback. Capture requires the standard microphone permission and explicit start/stop; no extra application attestation checkbox. Audio is decoded and resampled locally, and only editable text is inserted at the saved cursor (or appended when the draft changed). No automatic model send. Unsupported/error states retain manual typing. Physical microphone and speech accuracy have not been checked. Public model assets were installed under ignored public/models and public/ort; only the installer source is committed. Protocol voice paths are unchanged.

All newly introduced controls, file statuses, dictation messages, navigation and task-help messages now have static translations in every supported UI locale. Help retains English first and selected language second. The completeness test covers the full new-key manifest across all ten languages. Root TypeScript and three route/localization/insertion tests passed. Browser later confirmed Spanish controls and visible transferred new question with the old question preserved; the consultation answer remains an explicit STUB. Browser Whisper inference and physical capture are not yet claimed.

Whisper browser acceptance: the real browser worker loaded local assets and completed inference on generated silence without microphone access. Raw ASR returned the spurious word “you”; added a low-level silence gate so empty/near-silent or nonfinite input never enters recognition and empty output cannot change the draft. This is not a speech-activity or clinical-accuracy guarantee. Two insertion/signal tests and root TypeScript passed.

Preview runtime incident: owner saw Webpack factory `undefined.call` after live updates. Server still returned HTTP 200. Stopped only the 3207 Next process, preserved its `.next` directory at `/private/tmp/consilium-next-recovery-20261210-214451`, and restarted via npm run dev:preview. New and original case tabs then rendered correctly, including reload, both saved BMI results, ECG and source excerpt. Cases/keys/3107/integration processes were not cleared or replaced. No assertion is made that Next’s version-staleness notice caused the incident.

## Compact multilingual ECG stage

Native Consilium presentation reuses the existing AnalysisWorkbench preparation/privacy/analysis pipeline and the local ECG-opus adapter (source checkout confirmed b0d1c3b). No source application, weights or model prompts were changed. Entry: open ECG/computer/phone, large tracing or visual file preview, optional question, result. Books, council, case assistant and patient translation are absent from this compact screen. Digital measurements and classifier scores have separate sections; a photo/PDF/video is labelled visual evidence. Sampling rate is requested only for a CSV waveform without one. The adapter now preserves finite numeric measurement fields already produced by the local engine so labels/units can be localized without translating or recomputing measurements. Source method notes remain verbatim under technical status.

Vault drafts include local original bytes, prepared files, selection, question, result and edits, scoped to module/originating case/material. Explicit saves retain source links, preserve the old physician question and deduplicate the same run/text/files; removed source material refuses a late save. All new controls, format help, measurement status and units have catalog entries in ten UI languages. Root TypeScript and 15 focused locale, persistence, waveform and existing adapter tests passed. No live model result, physical phone or clinical correctness is claimed; browser acceptance follows source installation.

ECG live synthetic acceptance after installation: exact attached CSV opened from case 0f45c846 with case/returnCase/material and a 500 Hz waveform, without upload. Return without saving: one click, 2.590 s; Back restored that waveform. Typed a clearly labelled SYNTHETIC MANUAL ECG RESULT (not model output); reload retained it and the source. Save-and-return: one click after expanding destination, 1.580 s to the original case/result. Back reopened the same source and text. Repeated save left exactly one identical result. UI controls were exercised in EN/RU/ES/FR/AR/HI/PT/ID/TR/ZH; all showed translated labels, and ES was restored. No generation or physical-phone test occurred. On owner clarification, the existing video support is simply listed among ECG formats; no new video workflow was commissioned.

Repeated browser Whisper synthetic silence after the gate returned empty text; the temporary QA page was removed.

Owner-reported residual Russian in ECG: inspected the actual open tab (11), not only the earlier acceptance tab. Main controls switched, but expanded import/help exposed untranslated “С телефона” and “Видео”. Added both to every catalog and the key manifest, and added an audit of literal labels in the expanded ECG presentation/help. Initial UI and document language now use the English reference until the saved preference is restored, removing the Russian SSR flash. Four locale tests and root TypeScript passed before installation; reload acceptance follows.

Repeated-window guard: the acceptance opened duplicate views of the same source, which can hold older in-memory drafts. Instrument writes now check a revision atomically in IndexedDB; an older tab cannot overwrite a newer draft. Unchanged drafts are not rewritten on refresh. Working draft keys remain backward compatible; saved-result links carry their result ID and use a separate view draft, restoring the selected saved description. Re-saving an unchanged reopened result remains idempotent. Nine storage/instrument tests and TypeScript passed.

Expanded English ECG reload acceptance: the actual owner-open tab retained EN and displayed “From phone” / “Video”. Remaining Cyrillic in its DOM was saved case titles, not interface labels.

## Images stage · 10 December 2026 · 5b3b8a3

Compact native `/images`: one upload disclosure including existing phone transfer, large image/PDF/video view, retained profile selector, optional question, explicit Describe, editable preliminary result and limits. Books, council, patient translation, task picker and dictation do not appear in this view. Medical request prompts, existing routes and outgoing review are unchanged. ECG handoff creates a scoped local draft; radiology uses the existing embedded adapter and review gates. The four added labels are translated in all ten supported interfaces.

Checks: root TypeScript passed; five focused locale/instrument persistence tests passed. Actual Preview browser: a new synthetic-only fixture prepared a PNG and scoped drafts (not the native chooser); standalone opens in 1 click / 1.500 s including filling the manual result. Reload retains image, ultrasound profile, question and manually typed `SYNTHETIC MANUAL IMAGE RESULT · no model called.`. Explicit standalone-to-case save returned to `#saved-results`; saved source link reopened exact image and description. Re-saving unchanged left exactly one result. Repeat save button completed navigation in 0.897 s, 1 click after the save disclosure; full render timing was not reliably measurable because CDP waiting timed out despite visible content. Model waiting: none; no model called or stub response injected. Fixture setup is not a file chooser test. Native chooser automation stalled; physical phone and clinical output remain unverified.

ECG language recheck: actual owner tab had RU selected. Selecting EN translated compact controls, expanded phone import and help/video label. Reload retained EN and existing synthetic result. Russian saved case titles are user content, not translated interface.
