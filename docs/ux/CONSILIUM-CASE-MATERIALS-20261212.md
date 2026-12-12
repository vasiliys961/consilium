# Case materials and saved descriptions — 12 December 2026

Development branch: `chatgpt/case-materials-results-20261212`, stacked on `chatgpt/case-dialogue-20261212` (`67b7b5e`). The starting state was pushed separately as `chatgpt/checkpoint-case-dialogue-20261212`. Review target is the isolated loopback Preview on 3257. Accepted 3207 and camera HTTPS 3247 are not promoted or replaced by this work.

## Changes

- `356c5b1`: permanently visible materials area, existing file/folder/ZIP/QR/scanner intake, larger thumbnails and explicit local viewing. No second inbox or storage system.
- `4547025`: saved response Brief/Details, source-bound image and description side by side, explicit append to physician decision draft, and comparison of two saved descriptions. Comparison never rereads pixels or calls a model; its discussion button fills the question and selects saved responses. Study date and save time are distinguished.
- `a3195b7`: readiness uses the actual versioned next-turn plan, including imported analyses without a legacy materialsKey. Separate next-request badge; read, included, unassessed, excluded and changed remain different states.
- `8b77c96`: reproduced ECG CSV regression fixed. A 508 KB ten-second digital export was accepted as a file but silently lacked text because the workbench stopped at 200 KB. CSV/XML now use the bounded 24 MiB case limit without truncation; unrelated text retains its previous limit. Unsupported traces show the parser's reason instead of an empty preview.
- New deterministic copy is available in all ten interface languages. A Russian-only Supported formats label found during the EN browser run was corrected. No model translation is used.

Physician edits survive appending a suggested decision and page reload. Source matching uses stable IDs and exact material versions; a repeated filename is not enough. Changed masks or selected video frames do not inherit the former description. Merely selecting a reference never asserts that it was read.

## Software checks completed

| Check | Observed result | Boundary |
|---|---|---|
| Root full offline/synthetic suite after ECG fix | 1687/1687 passed | Includes mocked provider and real local HTTP boundaries; not 1687 clinical cases |
| Root TypeScript | Passed | Compile-time check |
| Exact source / case turn / readiness regressions | Passed, including re-enabled B and unread B after incomplete analysis | No automatic retry of unread B is promised in a plain follow-up |
| Local material preview | Two PNGs, correct saved description beside the exact selected source; no model call | Synthetic geometric targets, no patient |
| Comparison action | Pair fills one new question and two response focus IDs | Does not produce a new medical comparison by itself |
| Physician decision | Existing physician wording retained; identical second append adds nothing; reload retains draft | UI fixture explicitly labelled NO MODEL CALL |
| Calculator | BMI 180 cm / 81 kg = 25; fields/result survive reload; saves into the originating case; repeat save disabled | One actual local calculation; other calculator formulas have offline tests |
| Native Radiology | Complete offline suite 740/740 and native typecheck passed | Not a live CT, cloud read or 3D acceptance test |
| Universal Hub Bridge | Real HTTP test passed under official pinned SDK 10.0.404; Microsoft SHA512 verified | macOS process test, no Windows GUI or physical device |

Radiology contract tests had 14 failures before correction: brittle source formatting assumptions, stale expectations for the old send gate, and a missing independent NIfTI mask-proof helper. `93e4875` restores meaningful syntax and proof checks without changing runtime medical prompts, consent checks or provider requests. The native suite is not described as a browser test.

Bridge checks cover short pairing, consent, exact bytes/BOM/hash, independent operation, origin/host restrictions, unsafe path rejection, bounded requests, revocation/cancellation and expiry. The SDK is task-local in a temporary directory, without system PATH changes.

The PNG/description case uses imported synthetic **UI fixture** responses, not generated clinical results. No new paid model call was made for these new panels, source-binding tests or comparison action. Earlier real-call evidence and model limitations remain in [protocol acceptance](../protocol/CONSILIUM-PROTOCOL-01.md) and [Radiology exact-copy acceptance](../protocol/CONSILIUM-RAD-EXACT-COPY-20261212.md); they are not rerun or broadened by these tests.

## Remaining module acceptance

Physical instruments are unavailable, as confirmed by the owner. Instrument compatibility, microphone capture, Android/Windows GUI, phone camera reconnection/rotation and certificate-free onboarding remain unverified. The existing camera pilot remains isolated on HTTPS 3247; its LC endpoints are intentionally absent from protocol-only 3257, so enabling the camera UI flag there alone would create a broken route.

Existing offline coverage and prior protocol/library/Radiology real-route checks do not establish fresh clinical end-to-end acceptance of every module. In particular, native CT/MPR/3D and the historical CT 502 require separate exact-input reproduction; no automatic retry was added. Genomics, medicine safety, ultrasound and external guideline retrieval are not declared clinically validated by shell HTTP200 or unit tests.

Reference Doctor Opus RU, Global and links tabs stay open at the owner's explicit request. No patient data, vaults, keys, accepted installations, main, billing or deployments are transferred or modified.

## Final production browser follow-up

Build `msvjbOrPTzcCEhYqHMWcY` completed successfully and is running on 3257 with implementation `9d4b771`. The final documentation-only commit does not change that executable. HTTP200 was followed by actual browser checks:

- Reimported the 508 KB synthetic CSV through the ECG file picker: a rendered digital trace, **500 Hz / 5000 samples**, remained after reload. This proves complete local import/render/persistence, not new digital measurements, ECGFounder inference or a diagnostic model response. Old broken drafts correctly say their samples were not sent; they are not silently reconstructed from a filename.
- Clicked each of the ten ECG language controls and inspected the rendered interface. No Cyrillic outside RU in this synthetic view. Restored RU afterwards.
- Imported a separate synthetic case with saved materialVersions but no legacy materialsKey/inputSignature. Before updating3257 its empty Send button was incorrectly enabled; after the new build it was disabled with Add a question, observation or material. Adding one TXT enabled Analyze new material; only that TXT had Queued for the next review. Both old PNGs stayed Processed. Reload preserved the three materials and their states.
- A second distinct synthetic BMI calculation (180 cm /82 kg) saved into the same case with **one click /0.955 seconds until the case heading**, measured within the browser operation. Model wait0 seconds. The previous81 kg result remained a separate historical calculation. The old unchanged result's save button was disabled after reopening, preventing duplicate saves.
- The corrected Supported formats label was observed in EN. Local source2 was again paired with its own saved description. A requested640px viewport did not change the measured1280px viewport, so narrow-screen browser acceptance is **not credited**; the override was reset.

The three observed reference tabs remain open: Doctor Opus RU chat, Global chat and Global links. Accepted3207 (`ab00c3f`,321 existing dirty entries) and3247 (`37ffc6b`,clean) still returned HTTP200, the latter using its existing trusted CA without disabling certificate checks. Draft PR129 is stacked on the prior dialogue branch; no merge is performed.

## Independent review: unknown material versions

Avdey independently confirmed source2's green rectangle/description pairing, comparison-to-question without send, physician wording after reload, and only the new TXT in the queue. His separate browser showed both old PNGs labelled New or changed while an empty run was disabled. This stable combination did not reproduce in the development browser, where both remained Processed, but source inspection identified an incorrect New fallback during asynchronous version-plan loading and no distinction for missing imported version history.

`c851cd1` adds Version status unknown in all ten languages. A pending plan, missing verifiable historical snapshot, or a latest-response difference that is not queued does not claim that a material is new, read or about to be uploaded. Only the actual turn plan determines the queue badge. Historical descriptions remain readable but unknown bindings never gain a preview of the current file. Fifteen targeted tests and TypeScript passed; full root suite1689/1689 passed. New production/browser acceptance is recorded after the build completes.

Production follow-up: build `SS9excIfjjEOv5DSffgtC` serves the c851cd1 implementation on3257. A newly imported synthetic legacy case `222e892d-84d6-4c9f-8f83-566692828f2e` reproduced the same visible contradiction in the old build: both PNGs New or changed while empty Send was disabled. After updating, both show Version status unknown, no next-request badge, Send still disabled; RU/EN and reload passed. The previously tested `29f1b99b` remains unaffected: exactly two Processed PNGs, one New or changed TXT and exactly one next-request badge, enabled Analyze new material. No model calls or patient data were used. This closes the independently reported status defect without changing the actual planner or upload permissions.
