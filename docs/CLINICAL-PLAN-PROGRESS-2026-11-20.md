# Clinical workstation acceptance · 20 November 2026

The owner's six priorities remain the active plan. Learning mode is frozen; no new paid LLM/STT requests are authorized. All application LLM routing remains OpenRouter-only. Work is based on the preserved 6294681 workstation, not the old cosiliim snapshot.

## This increment

1. Materials → analysis → clarification → document → saved case: offline storage/API-contract tests pass, including concurrent returns and durable drafts. Found and fixed a Copilot defect: an older matching answer could suppress a fresh clinical run while document generation used the latest unrelated answer. Reuse now requires the latest answer to match. Regression verifies the document's analysis ID and preservation of materials and physician decisions.
2. Standard Sonnet / advanced Opus / explicit council: prior routing tests remain green. No new model comparison or paid inference. Council settings reset when switching cases; refreshing the same case retains the doctor's choice.
3. Copilot: per owner instruction, removed from the open clinical case to reduce clutter. Retained on the workspace landing page. Existing case-bound execution helpers remain available to the home assistant.
4. Module continuity: offline tests cover exact case/file identities, stale radiology sources, unavailable ECG results, genetics ownership and concurrent protocol returns. These tests do not establish live Radiology/ECG clinical readiness. Browser/module inference acceptance remains open.
5. Source and medication integrity: adopted the narrow #112 retrieval guard (refuse malformed/overflow instruction selections before network access). Adopted #99 text-export provenance: original council perspectives, explicit unavailable votes and prior physician revisions survive export. Neither change invents prescribing recommendations.
6. PR review: #96 continuity is already in the preserved base; #103/#109 must not overwrite its richer #97 guideline draft/report and encrypted portability contracts. #99 and #112 narrow changes adapted here. The previously adapted medication stack #104/#106/#107/#108/#110/#111/#114/#115 and source/provenance work #117/#118 stay under regression. #100/#116 fixture/scoring tooling is not a clinical model validation. #105 AssemblyAI activation remains deferred; #101/Nemotron are excluded; #113/#119 are the same learning-mode idea and are frozen.

## Verification and limits

Before the last UI-only removal: all 1401 offline tests passed and the production build passed. Targeted Copilot/provenance/medication checks passed (24 tests). No real provider calls, paid speech recognition, patient uploads, remote PR merges or standalone Desktop application edits were performed.

Still required: browser acceptance of the complete clinical journey with controlled responses; actual external module runtime return paths; clinician assessment of recommendations and medicine coverage. Do not describe these as completed merely because offline tests pass. Broader PR review is incremental, not blanket approval of every PR through 120.

## Additional completed acceptance

- Added a single real-function offline clinical journey (provider transport mocked): persisted material → Sonnet analysis → durable unsent clarification → staged question → second analysis → formatting-only protocol → same-case save → reopen/export. It verifies preserved materials, both answers, one question event, retained physician editor text, exact sourceAnalysisId and an untouched second case.
- Browser acceptance on two existing synthetic cases: the open case has no Copilot block; the landing page retains it. Enabling council in case A, returning to the list and opening case B resets the checkbox and backup allowance. No analysis buttons were pressed and no new cases or provider calls were created.
- Final TypeScript check passed. Latest production-code build passed before the one-line case Copilot removal; that removal was then typechecked and browser-verified. Prior full suite: 1401 passed; the new journey adds one further regression.

Next acceptance remains the same six-point clinical plan, starting with a controlled browser full journey and independent external-module runtime checks. The engineering checks above are not clinician validation or permission to run paid model tests.

## Browser acceptance · clinical journey · 20 November

Performed on Preview 3207 using the existing explicitly synthetic Transfer acceptance case; no real patient information or model generation was submitted.

- Switched from the learning option to the clinical version for acceptance.
- Reopened both existing materials (laboratory text and VCF).
- Entered a clearly synthetic unsent clarification, saved the case and reloaded: the editor retained it. Restored the prior empty clarification afterward.
- Opened the saved native protocol in its RU iframe. Its source and rendered text were restored, but browser automation could not activate controls inside that iframe. Editing/saving in that native module remains unverified in this run; no application defect is inferred from an automation failure.
- Followed the existing compact-editor link. The free original-analysis presentation restored the prior clinical output and explicitly warned that case facts had changed since analysis.
- Saved the original-analysis document without a model call; reopened the original case. Both old and new protocol records remained present, alongside both original materials. The new document retained its stale-source warning.
- New saved document: 74ced13a-472f-437e-9b05-abbd589ab2d4; source case: bf4f696b-cc83-4f2f-aa21-0d1eb3b66012 (synthetic).

This establishes the local browser draft/save/reopen/document-return path. New model-answer generation remains covered by the real-function offline journey and mocked OpenRouter transport, not a new paid browser model run. Native iframe edits, downloads/printing, and the independent diagnostic modules are separate remaining acceptance items.

## Browser acceptance · model controls · 20 November

In the clinical case UI, confirmed the standard/automatic depth is the default and the council checkbox is off. Selected the manual advanced option, observed the changed selected value, then restored automatic depth. Independently enabled the council checkbox and restored it to off. No analysis action was executed. Server-side route/repeat regression group passed 20 tests, including default Sonnet, automatic high-risk Opus, manual Opus and explicit council gating. The browser confirms controls; actual model identity is established by mocked gateway requests, not a paid inference.

## Home Copilot acceptance · 20 November

Found and fixed local case lookup ambiguity: a numeric case query previously matched substrings of UUIDs and other case numbers. Numeric commands now match the complete case number; full case IDs take precedence over incidental free-text mentions. Deleted records remain excluded and ambiguous name/title matches stay explicit choices. Two new regression tests plus the existing execution suite passed (10 tests); TypeScript passed.

Browser: `открой случай SYNTHETIC` offered the two actual synthetic matches, and selecting Copilot W5 opened that exact case with no Copilot block inside it. An unknown synthetic query stayed on the landing page and asked for clarification. `открой случай 1` opened the actual numbered case 1. Returned to the landing page. No case facts, documents or physician decisions were changed; no model-generation action was submitted. Provider-driven dialogue and task execution remain covered offline, not by new paid browser calls.

## Modules, safety and remaining PR review · 20 November

### Module boundaries

- Module persistence/return group: 26 offline tests passed. Real new radiology/ECG inference was not run.
- Genetics browser: existing synthetic case A restored its own VCF, clinical-context draft and unsent question; selecting B showed B's separate question without A's VCF. Returning to A restored A's exact draft/file. No consultation was sent.
- Radiology browser: viewer loaded in the selected synthetic case. A read-only GET to its local readiness endpoint returned OpenRouter provider, enabled=true, workstationConnected=true and configurationStatus=ready. This confirms configuration/readiness, not image interpretation or successful diagnosis. Initial cold readiness checks were temporarily unavailable while the module compiled.
- ECG browser: opened the ECG station with the same case ID and its context/materials. No signal or image inference was submitted.
- Found/fixed an actual station cross-case risk: changing recipient previously retained the old files/result. Case switches now save the outgoing draft and fully reload the selected case. Browser A→B→A confirmed B did not receive A's VCF, kept its own laboratory file, and A restored its VCF. Unsaved results require a discard warning. Read-only closed cases can exit without attempting a forbidden write when their materials/context are unchanged.

### Medication/source boundaries

- Fixed lost physician safety fields on both review routes. A shared typed serializer preserves allergy status/allergen names, pregnancy status, age, QTc, bleeding and the existing renal/electrolyte/liver context. Unset numeric facts remain null; unknown statuses do not become absent. The serialized note explicitly distinguishes false confirmation flags from documented negative findings.
- Corrected the in-case button label to `Проверить препараты`; it does not promise a full council while submitting a standard management review.
- Targeted source/medication group: 72 tests passed. Added PR98's distinct 30 fictional local-rule cases plus summary (31 passing checks).
- Browser local checker: current/proposed drug roles produced the existing warning with a source link; a confirmed matching allergen produced a caution; eGFR=-1 stayed unconfirmed and disabled the paid review button. All temporary fields were cleared afterward. No model call was made.
- Primary-source sample checked on DailyMed: [ELIQUIS, sections 5.2/7.3](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7be1f4c1-bb2f-4ded-ae9a-515d2a22f93e) and [ALDACTONE, sections 5.1/7.1](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0fed2822-3a03-4b64-9857-c682fcd462bc). Their pages and cited sections are accessible and describe the corresponding risk categories. This sample is not verification of every label, guideline, formulation or clinical recommendation.

### PR disposition and final engineering checks

See [PR-REVIEW-96-120-2026-11-20.md](PR-REVIEW-96-120-2026-11-20.md) for the per-PR retain/adapt/defer/reject decisions. No remote PRs were merged. No experimental Haiku-first clinical router, free-inference workflows or new STT activation were introduced.

Final full suite: 1437 tests passed, 0 failed/skipped. Production build passed for the current runtime changes; TypeScript passed. Working changes are committed on the isolated chatgpt development branch and installed in the existing Preview. Main/3107, Desktop originals and secret values were not changed.

Remaining acceptance requires new model/browser inference or independent human review: native iframe edit/save (automation could display the text but could not activate iframe controls), actual radiology/ECG outputs returning from newly analyzed examinations, and clinician assessment of diagnosis/recommendations/source applicability. Downloads/printing remain separately unverified in this increment. No paid calls are authorized by these engineering checks; learning-mode development stays frozen.
