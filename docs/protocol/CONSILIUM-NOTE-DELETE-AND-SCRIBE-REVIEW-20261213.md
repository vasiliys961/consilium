# Note deletion and scribe workflow review — 13 December 2026

Code checkpoint: `211c045`, branch `chatgpt/protocol-simple-notes-20261212`, draft PR132, isolated Preview3257. Production build: `Z7q0r9IfdoUPFPGeuVw4n` in `.next-simple-notes-final`. The owner clarified that the required action is **delete**, not an archive or a recoverable trash folder.

## Implemented

“Delete note” is beside the current note actions and beside each item in the saved-document list. “My documents” is now accessible from the top action row. A current note may be deleted before generation, with only typed/dictated source. Deletion requires one concise confirmation explaining that local text, drafts and prior versions will be removed. Cancelling does not start a write.

The vault transaction removes the saved-document entry, every `protocol-extension:v1:` draft alias whose document ID matches, and the document's shared version record. Embedded source, transcript, forms and versions disappear with those records. Unrelated notes, templates, cases, accepted protocol engines and external downloaded/exported copies are outside the deletion scope. This is application-record deletion, not a claim of forensic disk erasure or deletion of separately exported backups.

A content-free deletion marker (random document ID and `{version:1, deleted:true}`) remains to prevent old windows or a delayed result from re-creating the content. It contains no note text, name, timestamp or audio. Draft saves check the marker inside the same IndexedDB transaction as their write; note-list saves and removal use encrypted, revision-checked atomic batches. A deleted URL is refused, and the user can start a new note. Same-origin windows receive a local lifecycle notification; focus also rechecks deletion. Nothing is sent to a provider for deletion.

Only matching draft key ranges are read for batch preparation; unrelated case pixels and library records are not decoded. Concurrent changes cause a fresh local snapshot, never a blind overwrite. The first full run exposed exhaustion of the old three-attempt local CAS bound with four competing commits; the bounded retry was corrected and the full final suite passed. This is local storage concurrency handling, not a model retry.

## What other scribes do

This was a review of the vendors' official public instructions, not a signed-in trial or an accuracy comparison. No patient data or recordings were entered into those services.

- [Heidi — retrieve and delete sessions](https://support.heidihealth.com/en/articles/8885146-retrieve-and-delete-your-sessions): a visible session list reopens notes; manual deletion is permanent, and retention can be configured. Useful here: deletion must be an explicit, reachable action with its consequence stated. No automatic retention cleanup is enabled in Consilium.
- [Freed — Trash and note storage](https://help.getfreed.ai/en/articles/8991630-access-trash-note-storage-settings): manually trashed notes can be restored for seven days, then are deleted. This differs from the owner's chosen immediate-delete action. A trash folder alone would not fulfil the corrected requirement.
- [Freed — navigation](https://help.getfreed.ai/en/articles/14628610-navigating-freed): a hideable visit list, shorter document tabs and prominent recording controls keep the working note in view. Useful here: a reachable notes list and actions close to the current note, rather than another large form below it. Country-specific billing tabs are not copied.
- [Nabla — dictation versus ambient](https://help.nabla.com/en/articles/5417026): dictation provides explicit wording control for edits and short documentation; ambient captures the encounter. Useful distinction: the existing local sixty-second dictation button is not a validated full-visit ambient scribe. The new selected-text correction remains a literal local replacement, not an unrequested clinical rewrite.

The current stage implements deletion and list access. It does not claim to have implemented the vendors' longer recording, synchronization, or automatic-note-generation behaviour.

## Verification

- Final root suite: **1725/1725 passed**, no skips. Five added tests cover saved-note removal across aliases/history, unsaved source-only deletion, late save/history rejection, concurrent deletion and other-note preservation, encrypted/locked storage and ten-language controls. Related focused run:16/16 before the concurrency-bound refinement; final new deletion tests:5/5. TypeScript and the final production build passed. The emitted browser chunk was checked to contain the corrected eight-attempt local CAS bound.
- All destructive storage tests use disposable synthetic fake IndexedDB. No existing physician note was deleted as part of development. No model requests, microphone recording, payment, main merge or deployment are required by this stage.

- Actual IAB localhost3257,1280×720: both source/result editors initially blank in RU; delete disabled. Adding only a synthetic source enabled delete without generating a document. The actual RU confirmation named the note and explained permanent deletion of text/draft/versions. Dismiss retained the text; the temporary source was then cleared manually. The saved-document list showed its own delete action; the actual EN confirmation named the chosen synthetic saved note, and dismiss kept both that entry and its pre-existing source/manual result. Final RU reload retained blank fields and the saved-note count1. No existing saved record was deleted through the browser during this check.
- Actual bounds with the document list collapsed: “My documents” and current-note delete atY306–348; “Format document” remainsY440.5–482.5, within the first1280×720 screen. Console errors:0. No viewport override or synthetic case was introduced. The live deletion-confirm acceptance, deletion in two actual browser windows, physical microphone, Windows/Android and model output were not tested in this stage; synthetic storage tests cover the deletion/late-writer behavior separately.
- Accepted3207 remains `ab00c3f` with the same321 pending entries/status fingerprint; accepted3247 remains `37ffc6b` and clean. Only own3257 was restarted. GitHub remains draft; no main merge, deployment or billing activation.
