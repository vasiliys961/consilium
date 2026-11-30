# Council ablation pilot — 2026-11-30

Research only, based on PR #123 (1d6944332ca9cbf47cfd7e7265493fc5cb507c6d). No production files or routes changed.

## Run

Free, no dependencies or API calls:
```sh
node scripts/evaluate-council-ablation.mjs
```

Paid, explicitly authorized by owner up to $5. Use a dedicated OpenRouter key with total credit limit at most $5, no recurring reset, no other consumers, in a private env file or environment. Never commit credentials. Install repository dependencies first.
```sh
node --experimental-strip-types scripts/evaluate-council-ablation.mjs --live --env-file=.env.local --output=/tmp/council-ablation-results
```
The program verifies key limit, reserves for each concurrent request, applies model price ceilings, uses actual usage.cost receipts, stops on absent receipts/transport failure/incomplete output or budget exhaustion. Internal reserve is an estimate, not a provider guarantee; dedicated provider key limit is required. No live run is automatic. No patient data. Do not commit paid results automatically.

## Comparison

A: current Opus clinical draft. B: same Opus and schema, added role reasoning in the same request. C: current council prompts, all five council calls routed to Opus by experimental transport. D: current diverse council. All four use the same primary Opus and management task; no external retrieval or explicit second opinion. Completion capped at 6500 for the primary draft and 3500 for council/other calls, identically for corresponding stages. The compatibility transport requests JSON using the schema as a text contract instead of strict provider-side schema compilation, and omits temperature when reasoning effort is set; production response validation remains mandatory. This is a pilot transport adaptation, not a production change. C's production return metadata may name original role models; the transport receipts, not voice.model, identify the requested and returned model. A/B one main call; C/D up to six plus any ingestion calls. The council sees the initial draft in C and D; this is not a blind independent-first council.

Four cases, eight evidence packets, 32 planned combinations: QT and AKI with no added evidence, narrative interpretation, or actual synthetic PNG/CSV respectively; ACS and shock text-only. ECG is an artificial calibrated single-lead signal, not clinical image validation. CSV tests file ingestion not vision. Raw vs narrative isolates input representation imperfectly because image interpretation is an additional uncertain step. This is a pilot; not enough to establish non-inferiority or clinical safety. No claim about CT/MRI/radiography.

## Evaluation
Blind-review JSON includes case, evidence form, rubrics, draft and final council if present; variant/cost/model metadata removed where possible. Structure can reveal whether a council was used, so for stronger blinding independently normalize the final answers before review. Use exported synthetic-ecg.png and synthetic-labs.csv when scoring raw evidence. Judge A/B final draft and C/D final synthesis **with** its initial draft, also record correction or deterioration relative to initial draft. Score each checklist item 0/1/2 (absent/partial/correct), normalize to 100. Do not award specific diagnoses/findings when the decisive evidence was deliberately withheld. Record each critical error independently; critical errors cannot be offset by other points. Review at least twice, independently if possible. No LLM judge required. Compare paired complete packets only, report mean paired difference and critical errors, actual USD, token count and latency; avoid claims of significance with this sample. Compare A/B (role prompting), C/D (model diversity), base/report/raw within each variant (additional information vs representation). Compare B/C only as deployment choices, not a pure role isolation experiment. Report incomplete cases and spend separately.

No scores or paid test results are included. Run offline assertions before live execution. A successful offline plan does not validate API integration.

## First live attempt and fix
Run 46507520591 stopped on the initial provider HTTP 400, no completed rows, zero recorded charges (charge receipt uncertainty is not zero proof). Retry uses the same dedicated key, rechecks remaining budget, logs redacted provider error details, and marks technical failure nonzero. No substitution of models or unbounded retry.

## Resume after the first successful clinical draft
Run 46510364102: A/QT/base completed at $0.096556; B/QT/base returned HTTP 200 but failed validation at $0.110508. Known cumulative cost $0.207064. Resume skips the completed A row and links its original run; B is retried once by explicit owner request. Remaining internal cap $4.792936 or the smaller provider-reported key allowance. Raw ECG and CSV packets are prioritized before later text packets. The transport adds a concise JSON-only format reminder, strips only exterior formatting if the enclosed object already parses, and retains the production parser. An incomplete row with known charge is recorded without retry, not scored as a clinical answer; unknown charge/provider failure stops the run. The prior successful A has the earlier formatting instruction, so A/B QT/base is exploratory rather than a perfectly controlled pair. Other packets share the new reminder. Scores remain unassigned until review. Never infer all 32 rows completed from workflow success.
