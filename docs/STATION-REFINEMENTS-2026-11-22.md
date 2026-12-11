# Station refinements — 22 November 2026

## Specialist scope

1. TCM: added four examinations, targeted traditional inquiry, tongue/pulse limitations, eight principles, zang-fu, six channels, four levels, san jiao, materia medica/formula reasoning, acupuncture/moxibustion, tuina, dietetics/qigong/yangsheng, and a broad classical reference scope. Traditional pattern reasoning and modern clinical interpretation remain distinct. Exact classical quotations, chapter/page numbers or an assertion of having read a text require an actually supplied/retrieved passage. No full-text corpus was installed and no model was fine-tuned.
2. Longevity: prevention and functional healthspan remain first; added sports nutrition/supplements, peptide therapeutics and investigational products, geroscience and biohacking, regulatory/jurisdiction/date checks, evidence tiers and practical benefit-risk assessment. A brand such as Life Extension is not treated as independent clinical evidence. Research regimens do not become patient orders automatically.
3. School audit: inspected the maternal repository's `lib/prompts.ts`, GitHub blob SHA `1ea38064ff1a3307fd27405168c2242c77b22952`. `TITAN_CONTEXTS` mostly contains role headings (Braunwald, Anne Osborn, Felson, DeVita, Wintrobe, Williams); these do not load textbooks. Its longevity context is substantially longer (A4M/IHS/Hertoghe/5P). Kept useful reasoning lenses with critical evidence appraisal, without adding school names to buttons, credential claims, forced boilerplate, fabricated normal findings, or imaginary source access. Osborn is explicitly a neuroradiology lens, alongside neurological examination/localization.
4. Added ENT (`ent`) to selectable specialists and local routing. Ear/nose/throat, audiology/vestibular assessment and urgent presentations are described in the profile. All model routing remains through the existing OpenRouter gateway.

Maternal source: https://github.com/vasiliys961/doctor-opus-global/blob/main/lib/prompts.ts
Safety background reviewed (no fixed drug-approval claims copied into code):
- https://www.nccih.nih.gov/health/traditional-chinese-medicine-what-you-need-to-know
- https://www.fda.gov/drugs/human-drug-compounding/certain-bulk-drug-substances-use-compounding-may-present-significant-safety-risks

## Interface and instructions

5. Action buttons/summaries now have stronger type, borders, hover/focus cues and darker text, while primary action contrast and disabled states remain distinct. Applies to the workstation, consultation, scanner and help dialog.
6. Updated physician instructions and home guide: Copilot is on the home page; case-bound modules receive their case/materials automatically; current Sonnet/Opus/council policy, optional Haiku mode, case medication review, voice question entry and scanner/inbox transfer are described. Added five expandable reference topics. New short action labels, including ENT, are localized in all ten interface languages. New long reference help is Russian/English; other locales currently use an explicit English fallback for those paragraphs (not a paid translation call).
7. Analysis now has an explicit voice-input control beside the stage question. Reuses the existing bounded recorder and consent-protected transcription endpoint. Local audio preview precedes a separate paid transcription action; the result is appended to the editable question and never launches clinical analysis automatically. Abort/disabled/unmount handling prevents a result going into another case. Recording an encounter remains a separate existing Ambient workflow.

## Material intake

- Materials offers computer files, smartphone QR and an embedded scanner. A scanned PDF can be added directly to this case without downloading it first.
- The existing phone receiver stays mounted across tabs, but sessions are now scoped by case ID. Previously unscoped phone sessions are not silently assigned to a new patient; reconnect from the intended case.
- Scanner awaits asynchronous PDF delivery and shows failures without discarding pages. Phone receipt is not acknowledged when file preparation/addition fails.
- Standalone scanner inbox offers an explicit active-case selector and per-file copy. The original inbox file remains intact. Target case is reread after preparation, completed/deleted cases are refused, identical hashes are not duplicated, and latest case notes/results are retained.

## Verification

- TypeScript passed. All 1450 offline tests passed, including new specialist-scope and inbox-transfer coverage. No paid clinical/STT calls were made.
- Browser: ENT selected; updated help opened; voice action visible without activating the microphone. Found and fixed a duplicate React sibling key between voice input and library suggestions.
- Browser: synthetic SVG page -> scanner page -> PDF -> `scan-1795379302943.pdf` added to case `a0670611-5b84-4d4a-8155-90d59493791e`; material survived reopening. No patient data used.
- Real microphone/phone hardware and live model answer quality remain physician/device acceptance checks; offline tests are not clinical validation.
