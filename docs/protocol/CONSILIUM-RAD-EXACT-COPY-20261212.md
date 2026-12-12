# PNG / CR / DX exact-copy gate — 12 December 2026

The isolated 3257/3260 test revealed an existing defect: PlainImageAnalysis marked pixel and visual review true and acknowledged external disclosure programmatically. The first paid test was withheld. Its source reader, medical prompts and provider selection were not redesigned.

The corrected path prepares local raster copies, reuses VisionPrivacyPreparation for OCR, masks and actual manual review, and sends only that reviewed packet. External analysis has one explicit consent tied synchronously to frame identity, pixel hash, mask rectangles and manual-review state. Changing any of these invalidates consent. Cancel aborts preparation/request and never retries. An unreviewed or OCR-incomplete copy cannot enable Send. IMG is accepted by the existing local readiness display alongside CR/DX, with the same SHA, geometry and journal checks.

For one frame the visible Argon-only option defaults on and sends `singleReader: true` / `acknowledgeOnePaidCall`, using the existing server contract. This mode cannot automatically invoke Opus and does not offer the second-opinion button. Multi-image existing reader policy is retained. There is no automatic paid repeat, including after a 502. New UI labels have paired local dictionaries for all nine non-Russian languages.

## Actual evidence

- Child TypeScript passed. 74 related offline tests passed, including IMG readiness and consent binding changes for pixels, masks and manual checks. Root 1670 tests passed after the companion thumbnail correction.
- In the actual UI, the exact outgoing DX-01 copy was inspected. It is a generated geometric projection, explicitly SYNTHETIC / NOT A PATIENT, with a known high-attenuation circular insert image-right (patient-left by the R marker). It is not a CT slice, patient image or clinically validated phantom.
- Local copy preparation plus OCR: 3.458 seconds, tool-observed from Prepare to the exact-copy image becoming visible. This includes UI/tool overhead; OCR-only time was not separately instrumented. The earlier CT cold-start OCR timeout is a separate observation and was never bypassed.
- Cancel before sending stopped the local workflow; no model telemetry existed before the eventual explicit Send. Removing the human-review checkbox cleared external consent and disabled Send. Mask-change invalidation was checked offline; no additional paid call was used.
- Exactly one actual call: `google/gemini-4-argon`, HTTP 200, finish reason stop, 4619 input / 1713 output tokens, server model duration 36.218 seconds, provider-reported `usage.cost` USD **0.052736**. One model.started / one model.responded receipt; no Opus, no provider repeat.
- Model described the circular insert on the correct image-right / patient-left side and stated the synthetic/anatomical limitations. It counted nine paired arcs although the generator created eight. The diagnostic-style conclusion should be interpreted only as an unsigned description of this artificial image. This is evidence for this route and its constraints, not clinical accuracy.
- Original PNG and report were saved into the originating synthetic case `de67aae7-ea7d-4a64-bb78-d9b17fd16a13`. Save action 0.438 seconds; complete navigation latency was not separately measured. After reload, SHA binding was shown and the saved report link reopened exactly one PNG, with the historical description labelled unsigned. Existing CT ZIP materials were not mixed into that reopening.

The old reported CT 502 was not reproduced by this successful plain-image run. Physical microphone, Windows and Android remain unverified. No accepted 3207/3247 files, secrets or browser stores were moved or replaced. No main merge, deploy or payment enablement occurred.
