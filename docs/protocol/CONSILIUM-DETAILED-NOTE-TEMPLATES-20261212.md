# Detailed physician templates — 12 December 2026

Runtime commit: `70ecbaa`, following the checked independent-editor checkpoint `7366e9e`. The owner rejected bare section headings as insufficient and asked to recover the detailed templates previously supplied by Grok.

## Recovered material

The actual reference collection is local: `/Users/maxmobiles.ru/Downloads/doximity-templates/index.md` and its 15 Markdown files. The path and count match the 10 December Agent Bridge discussion. A fresh Git fetch did not replace the working tree; the useful full reference content was in these downloaded files, rather than in a newly delivered Grok PR.

Each file contains instructions and a separate example patient note. Only document organisation and field purposes informed this implementation. The application bundles original instructions, not the reference examples, patient names or treatment regimens. There is no runtime dependency on Downloads and the original files are unchanged.

| Consilium document | Reference material / adaptation |
| --- | --- |
| Initial visit | General H&P and Admission H&P; separate complaints, current illness, background, medicines, allergies, physical exam, clinician assessment, ordered tests, treatment, follow-up and optional recorded agreement |
| Follow-up | Original structure for interval change, treatment response and subsequent plan |
| Free-form note | Compatible stored `scribe` kind; dictation works for every type, not a competing workflow |
| Progress note | Inpatient Progress Note; interval information, examination/results, problem assessment, plan, disposition |
| Discharge summary | Discharge Summary; diagnoses, course, condition/destination, medication changes, follow-up |
| Specialist consultation | Specialty Consult Note; actual question, focused history, findings, clinician recommendations and follow-up |
| Referral | Referral Letter; recipient, specific question, relevant evidence, explicit urgency and actual attachments |
| Medication reconciliation | Medication Reconciliation; current/new/changed/stopped medicines and unresolved verification |
| Patient discharge instructions | Patient Discharge Instructions; supplied home-care and medicine plan, follow-up and discussed warning signs |
| Patient handout | Patient Education Handout; plain language about the supplied diagnosis and clinician-approved plan |
| Pre-visit review | Pre-Chart Review Summary; relevant history, interval events, results, medicines, pending work and questions |
| Results review | Lab and Results Review; exact dates, units and comparisons, with the clinician's actual interpretation/actions |
| Clinical addendum | Clinical Addendum; purpose, new fact, precise correction and documented impact, preserving the original record |
| Clinical letter | General local letter informed by Letter of Medical Necessity, without insurance identifiers, payment codes or assumed payer rules |

Prior Authorization Letter and Study Guide Maker are not added as general clinical note types. No automatic country-specific insurer/legal fields. Country/organisation and imported physician forms remain explicit choices.

## Behaviour

All fourteen default templates now contain section-level guidance in all ten supported languages. RU/EN have additional purpose-specific detail for medication status, referral, examination and corrections. The default initial template contains a real examination outline and instructions for connected history paragraphs, rather than headings alone. Template guidance is not a statement that an examination occurred, a medicine was prescribed or consent was obtained.

The physician can insert the template into the existing single source editor and replace or supplement the hints, type freely or dictate. Untouched helper lines are removed from the encounter-evidence portion of the reviewed payload, while the full template remains visible in the exact review. An unchanged pasted template does not enable generation; actual physician additions, including parenthesized clinical notes, do. Generated output is instructed to remove helper instructions and empty placeholders. Optional unsupported agreement sections are omitted rather than confirmed.

Only old **empty, untouched** automatic scaffolds upgrade. Existing source notes, transcripts, generated records, organisation-specific or imported forms and personal templates are retained. Haiku remains the default, model changes stay explicit and there is no automatic invalid-answer retry. Original native RU/Global protocol engines are unchanged.

## Checks and limits

- TypeScript and 18 focused checks passed after the final template/source changes. New cases cover 14 types × 10 languages, useful initial sections, absence of copied patient examples/US insurer identifiers, blank-template request gating and preservation of previously entered records/forms.
- Full final offline run after the last wording refinement: **1716/1716 passed**, no skipped tests. Production build **jQ7BSdj1_VB0dOZz0_lJo** passed and runs on the isolated 3257 instance from `.next-simple-notes`.
- Seven completed real Haiku results and one incomplete control request, all synthetic. Completed-result provider usage sums to **$0.0025133**; usage for the incomplete attempt was not recovered, so this is not a complete bill for eight attempts. No automatic application retry. The separate diagnostic request returned HTTP200 and complete JSON, which does not establish the cause of the earlier failure.
- Checks included a pasted detailed RU initial template plus sparse actual notes, an EN discharge and RU medicine reconciliation. No examination norms, consent or new prescriptions were invented in the inspected results. A refinement removed an unsupported principal-diagnosis label and guessed fluid routes seen in the first EN result. The RU result retained the supplied regimen but still described an unknown actual dose as disagreement and used one English word in a Russian sentence; **unreviewed medication documentation is not accepted** by these tests. Human fact/language review remains necessary. No claimed clinical accuracy or universal template fidelity.
- Actual browser: an existing empty RU scaffold opened with the detailed complaints/history/exam template and retained it after reload. Insert-template-only kept generation disabled; adding synthetic clinician facts enabled it. The actual privacy dialog showed the complete template once and the clinician evidence with unchanged helper lines removed. Cancel returned to the editor; the known synthetic input was cleared without a model call. The previous EN handwritten input and manual result edit were preserved. EN discharge showed detailed course, condition, medicine-change and follow-up guidance. No browser console errors. The RU editor was left blank with the detailed template visible. Source collection files are reference material, not automatically transmitted model inputs. No real patient record, physical microphone, camera, Windows, Android, main merge, deployment or billing activation in this stage.

## Main action visibility follow-up

Avdey requested a real 1280×720 check. The format button was at document Y=1284.5 even with the template collapsed (Y=2014.3 expanded). Commit `409778d` moved the existing single action/model row above the source editor. Final build `3tOlJe2jNwdWK9Wn6ljRi` passed TypeScript and production build and now runs from `.next-simple-notes-final` on3257. Actual browser viewport measured1280×720: button top440.5, bottom482.5, within the first screen. Detailed template content and blank RU input remained intact after reload and opening the template; console errors: none. No additional paid model requests.

Offline source-preparation regression `2d83627` preserves the unattributed statement about a discussed discharge in reviewed evidence and does not label it as a patient report. This checks deterministic preparation, not the truthfulness of a model paraphrase; the actual reconciliation limits above remain open. Focused18/18 passed.
