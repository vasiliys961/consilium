# Local dictation and selected-text correction — 13 December 2026

Code checkpoint: `5e6becb`, branch `chatgpt/protocol-simple-notes-20261212`, draft PR132. Isolated Preview3257 production build: `hI23OsJk7mOTbYz9--7Fy` in `.next-simple-notes`.

## Physician workflow

The new independent notes editor keeps direct manual editing in the document textarea. For voice correction, select the exact words in that textarea, open “Dictate into selected text”, verify the quoted target and start local dictation. Stopping recording starts local recognition and replaces only that selection. No selection means the microphone action is disabled. There is no audio-file upload, separate copy-and-paste transcript, paid-ASR control or raw-audio OpenRouter consent in this new notes flow. Input dictation uses the same local path.

The selected document ID, complete source text and UTF-16 range are captured before recording begins. A late result cannot silently target another occurrence or a changed document. If the target changed, the masked recognition is retained for explicit application to a newly selected target. The preceding document version is retained and can be restored. Manual changes invalidate old source anchors without replacing the original source snapshot.

## Before any OpenRouter submission

This flow reuses the existing browser Whisper worker: local model files and ONNX WASM, remote model loading disabled, no cloud fallback. Raw audio is neither sent to OpenRouter nor stored in the draft. After local recognition, the existing deterministic identifier filter runs before the text is stored in notes, document or transcript state. It masks detected identifiers; it does not certify that every identifier was found. The later explicit document-formatting action retains its existing exact-text privacy review before OpenRouter.

This change covers the **new independent notes UI**. Existing native RU/Global protocol engines and other application audio routes were not rewritten or represented as local-only.

## Actual verification

- Root offline suite: **1720/1720 passed**; focused related checks **17/17 passed**. TypeScript and the production build passed. New cases check a selected repeated phrase with an emoji/UTF-16 offsets, old-version restoration, stale/foreign/invalid target rejection, local identifier masking before stored result/transcript and preservation of clinical values/units.
- Actual browser on localhost3257: manual output editing, disabled microphone without a selection, exact quoted target after keyboard selection, enabled microphone with that selection, no audio-file/paid-ASR controls. The synthetic output was cleared, and reload retained the blank editor. No clinical case was created.
- Actual compiled production worker in a temporary synthetic browser harness recognized “Replace the selected words with this correction.” correctly. Result at **2957ms** from run; model ready at1238ms. The harness counted **8 same-origin fetches and 0 external fetch attempts** and rejected external fetches. No OpenRouter request or provider charge in this test. The harness and synthetic speech assets were removed from public after testing; only a local QA record remains under `/private/tmp/consilium-local-voice-qa`.
- The first worker probe failed because this isolated checkout lacked the ignored Whisper model files. Only the public model assets were copied from the existing accepted installation; no secrets or user storage were transferred. Installed model: `Xenova/whisper-tiny`, revision `5332fcc35e32a33b86612b9a57a89be7906102b1`, about45MB. Preview3257 alone was restarted to index these files, then recognition succeeded. Fresh installations still require the existing `setup:dictation` preparation step; no runtime cloud fallback was added.
- **Not tested:** physical microphone/OS permission/recording, live selected-text recording through to UI replacement, browser/device-wide ASR accuracy, Windows/Android, or clinical correctness. Engine recognition, UI selection and deterministic replacement tests are separate evidence, not a claimed physical end-to-end microphone test. A separate Node inference probe did not start because the existing native Sharp binary was unavailable; no dependency repair or provider request was made for that probe.

Accepted3207 and3247 servers/checkouts, main,3107, deployments, payments, original source applications, keys and patient storage were not changed by this stage.
