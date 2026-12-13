# Manual note writing, reviewable updates and trash — 13 December 2026

Scope: CONSILIUM-WORKSTATION-FINAL-01, item1; PR132. Owner explicitly deferred dictation during this stage. Manual-update code `8c3b510`; recoverable-trash code `546b74b`. Original native RU/Global protocols, their generation prompts and Word form exporter stay unchanged.

## Workflow and comparison

Official vendor instructions were read, not a signed-in trial. [Heidi Context](https://support.heidihealth.com/en/articles/8974419-session-context) accepts shorthand and examination details; updates after generation require an explicit regeneration/sync. [Nabla section regeneration](https://help.nabla.com/en/articles/10364226) lets a clinician update one part while retaining the rest and offers undo. [Nabla Magic Edit](https://help.nabla.com/en/articles/780930) separately accepts instructions for rewriting a generated document. [Freed's editor guidance](https://help.getfreed.ai/en/articles/11796456-templates-that-learn) distinguishes literal edit dictation from resuming an encounter and regenerating its note. These are distinct operations, not a guarantee that typing automatically rewrites a finished document.

Our manual flow uses one free-form source field. The physician may write fragments; no compulsory per-section entry. First action: **Format draft**. The right side remains a continuous editable unsigned document. Changing source does not send data or overwrite the right side. It shows **New source information is available** and **Update from notes** beside the document.

An explicit update uses the existing exact-text privacy review and request path. The result is retained as a proposal, not committed over the physician's text. A bounded local three-way line comparison uses the previous generated text, the current manual version and the new proposal. Independent manual edits survive. Overlapping differing edits show both formulations and require a choice. Non-overlapping suggestions can also be kept or rejected. The combined preview is visible before **Apply changes**. The current version is archived on apply. Cancel, provider error and request cancellation retain source and document. A proposal, including choices, is stored with the local draft and can be resumed after reload. Changed source/document snapshots cannot be applied accidentally.

This detects overlapping text changes, not all semantic or clinical contradictions. A physician reviews the proposal and facts; the UI does not claim automatic semantic reconciliation. Large notes or old records without a reliable generated baseline fall back to whole-document comparison with an explicit choice. No hidden rewrite, per-keystroke provider request or automatic model retry.

## Trash

The owner's latest instruction requested a recoverable trash folder. **Move to trash** is the main current-note and saved-list action. It includes unformatted source-only notes and retains text, transcript, template, blank Word form, baseline/proposal and previous versions locally. Draft aliases are removed from the active editor; a lifecycle marker closes stale windows. The Trash view offers **Restore** and the previously implemented **Delete permanently** with confirmation. No timed purge is enabled.

Restore retains the note ID and recreates its canonical draft. A new lifecycle epoch prevents pre-trash windows from overwriting it after restoration. Old cached variants are retained in local history when they differ from the chosen head. Source-only notes can be restored without inventing a generated document. Trash and restore use the same encrypted vault and guarded atomic batches. Permanent deletion also removes the trash entry. Downloaded copies or external backups are outside these actions.

## Verification

- Full offline run after both changes: **1738/1738 passed**, no skips. Related final focused run:18/18 (7 update,6 trash,5 permanent deletion tests). TypeScript passed. Destructive storage checks use disposable synthetic fake IndexedDB.
- Update cases cover first formatting, independent manual wording plus added examination, overlapping SpO₂ changes with explicit resolution, changed-snapshot rejection, proposal persistence/reload, cancellation, repeated lines, insertions/removals, legacy/large-note fallback and ten languages.
- Trash cases cover identity/content/form/history roundtrip, unsaved source and alternate cached drafts, stale writes before and after restore, retained lifecycle epoch when restoring a previous version, permanent deletion, locked/encrypted storage and ten languages.
- No speech-worker, microphone, model selection or ASR-quality change in this stage. The user's reported dictation failure remains open. Offline and stub tests do not establish model text quality or clinical correctness.

## Actual browser acceptance

The temporary authored route used the actual editor, local draft/vault, comparison UI and exact-text privacy review, with an injected, visibly labelled **SYNTHETIC TEST RESPONSE — NO MODEL** result. It used a fresh standalone note ID `2f3aee22-2222-4333-a444-1234567890ab`, only in the IAB localhost3257 origin. No external model requests, audio capture or real patient data. This is UI/persistence acceptance, not model-quality acceptance.

Passed in the browser:

1. Free-text source “Кашель 5 дней. Температуру не измерял. SpO₂ 97% на воздухе. Контроль через 3 дня” → explicit Format draft → existing exact-text privacy review → predefined coherent three-section draft. The fixture did not add fever denial or diagnosis; this is not a claim about a provider's answer.
2. Right-side physician wording changed to “Кашель около пяти дней, со слов пациента”; new examination appended on the left. The document remained unchanged while typing; the new-data message appeared. An explicit update showed the added examination while retaining the manual complaint wording. Cancelling the proposal retained both editors; a later explicitly requested proposal was applied and retained version1.
3. A manual98% saturation versus the proposed94% showed both formulations, with Apply disabled until a choice. The physician choice to keep98% survived a browser reload. Applying retained that value, the earlier manual wording and examination; previous versions count2.
4. A predefined synthetic failure kept source and right text, and showed the existing failure/no-automatic-retry message. A delayed fixture request exposed Cancel; cancelling retained both sides. No provider was contacted in either path.
5. The disposable document was saved, then opened in a second real browser tab. Moving it to Trash in the first tab reduced active count2→1 and increased trash0→1. The old tab closed the document and had **zero DOCX or Save buttons**. Restore brought back the same ID, source, chosen98% wording and two versions. A subsequent manual edit and save worked after restore and survived reload.
6. A previously lost unsaved title was found during QA and fixed in `f05cabc`: the title is now in the autosaved draft. A changed title survived reload and appeared correctly when the test note was moved to Trash again. Final related focused run18/18 passed after this small follow-up. One clearly named `SYNTHETIC MANUAL SCRIBE QA · draft title` note remains recoverably in the test browser's trash; the earlier saved EN fixture is unchanged. No clinical case was created or existing physician document deleted. No irreversible browser deletion was performed.

The temporary authored route and generated QA route types were removed before the final production build. Speech-worker and microphone source files have no diff in this stage. Final production build, entry-page visibility and removed-route HTTP status are recorded in the final follow-up below.

## Checked baseline before the ready-template follow-up

Production build `B1FUYt6ED_BJ7Zq5PgydA` passed and was started on3257. Real external Chrome opened the RU independent editor. Notes route HTTP200; removed temporary QA route HTTP404. Code baseline `f05cabc` is on GitHub. This records the manual-update/trash state before the owner resumed the ready-template change.
