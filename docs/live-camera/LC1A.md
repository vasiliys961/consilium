# Consilium Live · LC1a

Owner authorized implementation on 12 December 2026. Scope: isolated Camera nearby pilot only; [accepted specification](https://chatgpt.com/space/page_f9aef8a85c388191a5cdacccf7e03be1). This does not close G-WORKSTATION/H5 or authorize clinical use.

## Isolation

- Worktree: `/Users/maxmobiles.ru/.codex/worktrees/live-camera-lc1a/consilium`; branch `chatgpt/consilium-live-camera-lc1a-20261212`, baseline `92546cb`.
- No install into active Preview3207, main, port3107, production, Hub runtime or existing PhoneImport/SonOpus. Independent dependency directory; no application `.env`/keys copied.
- Feature default off. `dev:live-camera` explicitly enables it in this checkout. The dedicated server denies application `/api/*` paths except five explicit file-transfer endpoints and serves only phone/asset paths to non-loopback clients; media is browser-to-browser, not a server video relay. No model or billing calls.
- Physician bootstrap is loopback-only with same-origin POST and HttpOnly/SameSite cookie; phone receives only a room capability. Invitation in URL fragment contains no case information, expires after two minutes, and is consumed only on explicit consent/claim. Role tokens and ICE payloads stay transient and are not logged.

## Current implementation

One fixed synthetic case, explicit phone stream consent and separate still-frame consent, microphone disabled, MediaStream preview, snapshot/retake/use, stable frame ID and captured time/resolution/source. Reuses `persistRadiologyMaterials` and source-byte hashing; no automatic case, image analysis or clip. Stop releases local tracks/peer immediately; remote endpoint stops on signal/poll or bounded timeout. Phone backgrounding or leaving either page ends the session; covering the receiving computer does not deliberately stop it; no automatic restart. Capture requires decoded frame progress, advancing sender progress and changing image content. Static scenes are conservatively blocked in this pilot; move the test target before capture.

Ten UI languages and isolated help are included. Old QR transfer and SonOpus sources are not edited. Local HTTP mode is **only** for synthetic desktop tests; it binds loopback and is not a phone-camera fallback. The synthetic canvas sender is visible only in HTTP synthetic mode. An optional address-free diagnostic panel is available in both pilot modes so physical testers can report candidate types/counters and RTP frames without SDP, addresses or tokens.

## Product onboarding requirement

Manual local-CA installation is for supervised development acceptance only. The owner requires ordinary users to connect without certificate installation or IP/port setup. See [product connection decision](PRODUCT-CONNECTION.md). This requirement does not silently authorize an external service or replace the strict offline acceptance gate.

## Run

- Desktop synthetic transport test: `LC_TEST_HTTP=1 LC_PORT=3247 npm run dev:live-camera`, then `http://127.0.0.1:3247/live-camera`.
- Real LAN test: `LC_TLS_KEY=... LC_TLS_CERT=... LC_PHONE_ORIGIN=https://LAN-IP:3247 npm run dev:live-camera`. Physician opens `https://localhost:3247/live-camera`; phone opens the short-lived QR link. Both must trust the certificate; no browser-warning bypass.
- Optional `node --require ./scripts/openrouter-only.cjs scripts/live-camera/prepare-tls.mjs LAN-IP` generates a short-lived local CA with name constraints restricted to localhost/loopback/current LAN IP, and a leaf certificate. It never installs trust or changes OS/network settings. Runtime keys/certificates are git-ignored. Only the public `Consilium-LC1a-Test-CA.cer` may be transferred to the iPhone, never a key.
- Installing trust on Mac/iPhone is a separate explicit user action. iPhone manual installation does not itself enable SSL trust: [Apple instructions](https://support.apple.com/en-us/102390). Remove the test trust/profile after acceptance. [Camera secure-context requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [frame callback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback).

## Evidence and remaining acceptance

Automated: 10 LC1a tests passed, including HTTP origin/roles, token expiry/replay, consent, immutable case, timeout, freshness, idempotent saved artifact, PNG dimensions, ten-language controls, rejection of non-host bundled SDP, a rejected candidate followed by a valid candidate/answer, and explicit file-transfer receipt/ack/dedup. Full root suite **1625/1625 passed**; root TypeScript and production build passed. The only build warnings were the existing CSS/autoprefixer warning. With the feature off, production `/live-camera` and `/live-camera/phone` render the not-found page and no camera UI (Next streamed response status is 200); `/workspace` remains available. This is not a claim of HTTP 404.

Observed browser boundary: QR/claim and SDP/host-candidate signaling work in the test harness; a video track arrives. Both in-app browser and ordinary Chrome tests ended in ICE failure before decoded frames. No successful live stream, snapshot from a live stream, latency acceptance or physical-phone success is claimed. Failure stopped the session and left Snapshot disabled. This is an unresolved transport acceptance issue, not proof of a network/environment cause. Address-free diagnostics during checking showed UDP pairs with requests sent and zero responses received, no encoded frames/packets. Sending SDP only after complete ICE gathering also reached stable signaling and checking with zero responses and no decoded frames, then was manually stopped. This comparison does not establish the network cause. The current default uses complete gathering; candidate queues remain safe for a trickle-speaking peer. Diagnostics preserve checking stats without storing SDP, addresses or tokens.

User identified iPhone/Safari for physical acceptance. Still required: trusted HTTPS on both devices, one Wi-Fi with external internet/mobile data off, three pairings and ten-minute moving target, real refusal/rotation/background/outage/Stop/expired/foreign-case tests, frame saved exactly once in original case after reload, and measured first-frame/snapshot/Stop timing. Mocks and desktop canvas streams do not replace this acceptance. No paid services, TURN, clip, Telegram, translator or protocol work.


## Follow-up checks on 12 December 2026

- Existing PhoneImport and SonOpus source files remain unchanged. The isolated server adapts the existing `packages/phone/bridge.ts` queue on its own HTTPS origin; it never starts the shared 3108/3208 relay. Session creation and receiving events are loopback-only; phone upload/heartbeat/status require the independent file capability and same-origin POST. Fallback file capabilities expire after twenty minutes. The old queue's in-memory behavior is reused; this is a separate explicit file transfer, not a live-video media relay.
- Browser fallback: Camera nearby → original synthetic case → existing phone QR → separate sender → typed synthetic TXT (no microphone) → Send → one material in original case → phone receipt “computer confirmed” → receiver reload with the same single file. No analysis was invoked. This is a desktop browser file-transfer test, **not** a physical iPhone test.
- HTTPS uses the generated local CA via explicit `curl --cacert`, never `-k`. Actual checks: localhost owner page200; LAN phone page200; LAN workspace403; LAN owner bootstrap403; model API403; normalized path traversal to workspace403. No system trust was installed. The LAN path allowlist uses canonical paths and exact phone page names.
- Current isolated HTTPS pilot: `https://localhost:3247/live-camera` (Mac) and QR to the Mac's LAN IP (phone). HTTP synthetic controls are disabled in this mode. Port3247 is fixed; no active station is replaced.
- **Not accepted:** a live decoded frame, live snapshot/use/return, measured first-frame/snapshot/remote-Stop times, physical iPhone permissions/rotation/background/outage/offline operation, or ten-minute stability. These remain required, even though persistence/freshness/roles pass automated tests. The physician role is only the loopback pilot credential; production identity/access control is outside this synthetic pilot.


## Simple smartphone/computer flow follow-up

The owner requires equal Windows/macOS and Android/iPhone targets, one QR pairing while the connection remains active, and Stop on both endpoints. Phone sharing is now an explicit Enable camera action with explanatory text, without a separate stream-consent checkbox. Still-image permission stays separate and can be revoked; it is not requested for every image. Stop is a large button on both screens. Start without an invitation is disabled and explains how to open a QR/link.

Responsive paired endpoints renew the same session and physician cookie, so the original twenty-minute credential window no longer interrupts active work. This does not extend an unclaimed two-minute QR, survive explicit Stop/phone backgrounding/navigation, infer physical proximity, reconnect an ended camera automatically, or remove peer timeout checks. Consent and pairing are never persisted as a global camera authorization.

Stop sends a best-effort immediate peer control message as well as the authenticated signaling request. Tests cover both initiators, expiry of idle peers, no revival after delayed claim/camera permission, and a same-ID active pair beyond twenty minutes. Desktop synthetic checks do not establish physical remote-Stop latency. The HTTP-only synthetic iframe harness remains mounted after owner Stop specifically so closing an iframe cannot be mistaken for a remote Stop.

The dev npm entry point is portable JavaScript rather than a POSIX environment assignment. Windows installation and physical Android/iPhone media paths still require actual tests; see the explicit platform matrix in PRODUCT-CONNECTION.md. A publicly trusted, certificate-free user onboarding route is still not implemented or deployed, and the unresolved media transport acceptance remains open.


### Actual follow-up browser observations

- EN plus nine localized phone screens show one Enable camera action, one optional still-image checkbox, and Stop. No separate stream-consent checkbox. Browser UI checks are desktop checks only.
- A new QR/link opened in the already loaded sender iframe now replaces the invitation and resets it to ready; camera remains off until the new explicit start. This fixes same-path/hash-only navigation after Stop. Invite fragments are removed from the visible/history URL after handling.
- With the test sender iframe left mounted: computer Stop produced Stopped on both screens, and the sender diagnostic reported its source track ended. A separate sender Stop cycle also produced Stopped on both screens. The sender was a moving synthetic canvas, not a physical phone.
- An independent two-peer video probe now bypasses the signaling server entirely and is available only in the loopback HTTP synthetic mode. In-app browser: twelve-second timeout, 0 decoded/encoded frames, 366 candidate-pair requests, 0 responses; ordinary Chrome: twelve-second timeout, 0 decoded/encoded frames, 360 requests, 0 responses. Both probes released their synthetic source tracks (ended). This reproduces failure outside the application signaling exchange; it does not establish the cause or a physical phone result. Browser/VPN/firewall/security settings were not changed. No relay or STUN/TURN was introduced.


Latest source checkpoint validation: **1631/1631 root tests**, including all **16 LC1a tests**, TypeScript and production build passed. Diff whitespace check passed. Existing CSS/autoprefixer build warning remains. No model, cloud media, billing, certificate trust or OS/network setting change occurred. Active Preview3207/main/3107 remain untouched. Physical phone acceptance and a production certificate-free onboarding route remain open; these results must not be presented as a working smartphone video session.


## Physical-attempt interruption follow-up

The owner reported that an image appeared only on the iPhone, followed by Stopped/new invitation required on the iPhone. No image reception on the computer is confirmed. Inspection found a receiver-side defect: its document visibilitychange handler deliberately ended the session whenever its window was hidden/covered, conflicting with the stated ability to use Safari/chat over the receiving window. The receiver now ends on pagehide/unmount/case change/Stop, not merely blur or visibilitychange. Phone-side background handling remains unchanged. This is a concrete defect fix, not proof of the sole cause of the reported interruption.

New lifecycle regression tests and the existing suite: 18/18 LC tests and TypeScript passed. The last full root1631/build evidence remains the previous ac25912 checkpoint; no new full build is claimed for this urgent client-lifecycle fix. Fresh physical retry is pending. The phone UI distinguishes local preview from receipt on the computer.


### Repeated iPhone preview-only interruption diagnostics

The user again reported an iPhone preview followed by new-invitation required, with no computer image confirmed. The receiver page had subsequently navigated to the case workspace; leaving the receiver intentionally closes it. Return to case now opens a separate tab, keeping the receiving camera tab alive (covering it is already allowed). No sole cause is inferred for either physical attempt.

Stop now carries a fixed, validated reason code. The server retains only bounded participant hashes and end reason for two minutes after deletion, reveals the reason only to a former authorized participant, and never re-enables an ended room. Client diagnostics cache only their existing address-free counters/end reason locally for twenty minutes, separately for phone/owner, so navigation cannot erase the evidence. No case identifiers/names, credentials, SDP, network addresses or media are added to the status cache. Connected/checking RTP counts are cached before close. Return-panel diagnostics can read the last record when the peer object has gone away.

Validation for this diagnostic patch: 20 LC1a tests, TypeScript and diff check passed. New tests cover former-participant-only end reasons, expiration, no capability revival, local record TTL/storage failure, and omission of candidate addresses/ports from diagnostics. No new full root/build or physical video success is claimed; the previous full root1631/build belongs toac25912. The isolated server must restart to load the new reason handling before a further physical attempt.


Read-only network follow-up found configured system VPN connections disconnected, macOS firewall/block-all disabled, LAN/default routeen0, and visible Chrome/ChatGPT Local Network toggles enabled. No setting was changed. The underlying zero-response cause is not established. The owner was asked to decide whether to extend scope to the separately documented local HTTPS experiment; no implementation/activation before that decision.

The latest standard offline root command (`npm test`) passed **1635/1635**, including20 LC tests. An additional run with the guard preloaded had1634 pass/1 fail in provider-runtime.test.ts: that test replaces fetch with a mock and requires the guard itself, so the preloaded require cache prevents its intended reinstallation. No actual provider request was made by that failed assertion, and the application runtime/guard/test source was not changed to make it pass. The standard run passed that test. Production build evidence still belongs toac25912; no new build for the diagnostic patches is claimed.


## Owner-approved local HTTPS experiment — 12 December

The owner explicitly approved the separate local HTTPS frame route and reiterated Android/Windows as equal targets. It runs only with `LC_LOCAL_FRAMES=1 npm run dev:live-camera` plus the existing HTTP-synthetic or trusted-LAN TLS configuration. Normal app defaults, Preview3207, main and the previous WebRTC evidence remain unchanged. No third-party service, dependency or model call was added.

See HTTPS-FALLBACK-PROPOSAL.md for enforced limits and actual desktop browser timings. The browser→binary HTTP→JPEG decode→MediaStream→PNG→same case→reload path passed with one saved640×360 frame and no duplicate. Both Stop directions were observed, and a second pairing without still permission could display live imagery but could not capture. A regression test covers the QR scan window separately from post-claim first-frame and established-transfer deadlines. No physical Android/Windows or new iPhone success is claimed.

Validation at this experiment checkpoint: **1643/1643 standard root tests**, including **28/28 LC tests**, TypeScript validation in the production build, and the default-off **production build** passed. Diff whitespace check passed. No physical phone success or certificate-free onboarding is inferred.


## HTTPS physical retry: still not accepted

The owner reported another iPhone-only preview followed by interruption; no image on Mac. Receiver record from11ec608: transport https-frames, owner_signaling_timeout, decodedFrames0, sourceFresh/receiverReady/captureFresh false. That record does not distinguish a missing control poll from missing first media, nor locate a source-encoding/upload/server/decode failure. Do not infer a network/Safari root cause or claim this fixed.

Added a bounded phone transport report to the existing authenticated poll: numeric source video/readiness/dimensions, encoded/oversized/slow/empty blob counts, upload attempts/successes, HTTP status and fixed error enums only. The receiver retains its latest report with server frame sequence and local control/frame ages in the existing local status record. Arbitrary text, tokens, addresses, user-agent, case information and pixels are stripped; reports cannot revive ended rooms or update through another phone credential. No new service, recording or request-body logging.

Validation:30/30 LC tests, TypeScript and diff check passed. Actual desktop synthetic source reported36 encoded/uploaded frames, server sequence37, receiver37 decoded frames, and retained counters after phone Stop. This validates the diagnostic path only. The last full root1643/build evidence belongs to11ec608; no new physical success is claimed. A further physical request must use the newly loaded code and an explicitly visible receiving window to distinguish the receiver's execution from the actual iPhone source.


### Receiver stalled / phone document revision guard

The next physical attempt again ended without a computer frame. Retained receiver status: control poll age22332ms, no frame transfer age, claimed true, HTTP429 from the frame path, phoneStatus empty, serverSequence0, decodedFrames0; owner_signaling_timeout. A250ms watchdog observed this large gap, so receiver execution/request progress must be investigated. This alone does not prove suspension of the embedded browser or an iPhone network cause. The server log had no new phone document GET after restart; a previously loaded phone page can accept new hash-only invitations without loading updated client code. Stale phone code is a supported diagnostic concern, not the proven cause of failed media.

Invitations now carry a non-secret document revision in the query and keep the capability exclusively in the fragment. Removing the invite preserves the revision. The HTTPS experiment rejects an old/missing client revision before consuming its invitation, so an already loaded older phone cannot silently bypass the new diagnostics. The guard is scoped to the separately enabled HTTPS experiment; default WebRTC behavior is unchanged.31 LC tests, TypeScript and diff check passed. Browser synthetic: versioned invitation reached Live, Stop reached both endpoints, then the same phone page accepted a new invitation while remaining off until explicit start.

Ordinary Chrome on Mac is the next receiver comparison to separate the embedded receiver from transport; native UI automation timed out twice, without changing settings. Physical acceptance remains open. No further identical QR retry is evidence of a fix. Full root/build evidence remains11ec608.


## First confirmed physical HTTPS image — iPhone to ordinary Chrome/macOS

At code checkpoint035375e the owner reported that the image worked on both devices. Native Chrome inspection independently showed Live on the receiver in a new SYNTHETIC case, enabled Snapshot (still consent granted), source camera720×1280 and decoded output405×720. Receiver diagnostics subsequently retained190 decoded frames; phone counters showed256 encoded/upload attempts,246 acknowledged uploads,0 oversized/slow/empty encodes and0 errors; server sequence257. Counters are sampled at different times; no exact frame-rate, latency or loss benchmark is inferred. The new phone document revision was requested from the server.

The session then ended with the explicit server reason phone_background. That is the phone page's intended privacy stop when it leaves the foreground, not evidence of the earlier unknown transport failure. No automatic camera restart occurred. The receiver inspection confirms physical image delivery; it does not isolate whether Chrome, the reloaded phone client, or both explain the difference from previous failed attempts. WebRTC remains failed/unaccepted.

The attempted receiver Snapshot occurred at/after the session ended; no frame preview or saved physical attachment was confirmed. Physical still capture→Use→same case→reload/idempotence, Stop latency, rotation, ten-minute stability and offline pairing remain pending. Android/Windows remain untested. No further runtime change was made for this evidence checkpoint; full root/build remains11ec608 and31 scoped LC tests/types/synthetic version flow belongs to035375e. Camera/TLS services were not restarted during the successful physical inspection.


## Physical still saved/reopened and compact controls

The owner took several Snapshots, then explicitly saved. Native Chrome showed one405×720 preview (08:07:51.984UTC) with Saved once in the original case and disabled save/retake. Return opened the same SYNTHETIC case7857c638 in another tab. Materials contained exactly one attachment live-frame-f7bf243f-5eec-44c4-b2ba-885f1c1659c8.png, about580KiB. Reload of that case retained the same single file; the discussion listed the same material, not a second attachment. No analysis/provider call occurred. This confirms physical capture→explicit save→same case→reload without duplicates for this test, not clinical image quality. The receiver tab was closed deliberately before UI changes.

Owner feedback reproduced: QR, live picture and controls were separated vertically and did not fit together. The doctor screen now uses a compact header, side QR during pairing, bounded video, preview overlay and one adjacent action panel (Snapshot/Use/Retake/Stop). Used QR disappears on first live image. Consent, fixed-case and freshness gates are unchanged.31 LC tests and TypeScript passed. Desktop synthetic pairing→QR hidden→capture→save passed; at1280×720 the action row was visible. Final short-window geometry is checked again with the subsequent universal-camera work.


## Universal local collection — owner-requested follow-up

The owner explicitly requested a camera collection independent of clinical cases and camera access alongside phone-file upload from individual modules. `/live-camera` now opens without creating a case. Snapshot captures a preview; Save snapshot explicitly persists it in the current origin/browser vault. Destination selection is a separate action. Collection capacity is 24 snapshots / 48 MiB; reaching it refuses the new save without silently evicting existing images. Stop ends the live source but retains saved snapshots. Nothing is automatically submitted to an analysis model.

Selected images open independent, idempotent drafts in ECG, Images, Ultrasound or SonOpus, or a persisted Radiology batch. These copies do not overwrite an edited draft and survive removal from the collection. Camera nearby next to phone upload can return selected snapshots directly to the originating tool using exact-window, same-origin and receiver-capability checks plus acknowledgment. Explicit case attachment appends to the latest active SYNTHETIC case; standalone Create a synthetic case is optional, reserved/idempotent and cannot replace newer case work. Video-frame provenance and the non-original-study warning survive file intake and module/case export. Existing reviewed-frame cloud boundaries remain in force.

Browser evidence on the SAME `http://127.0.0.1:3247` origin in the in-app browser, using a moving synthetic canvas (no phone, patient or model): saved three 640×360 frames without a case; reload retained all three; explicitly sent two to Images; opened Camera nearby from Images and explicitly returned the third; repeated return and reload retained exactly three module files. A selected frame opened in ECG. After a fresh module reload and a newly opened camera child, returning an already imported capture still left exactly three files. Explicit Create a synthetic case produced one attachment; reload retained exactly one, while all three collection frames remained available. Merely opening a module did not import the whole collection. At 1280×720 the compact live picture occupied y349–589 and Snapshot/Save/Stop occupied y625–669; QR was hidden after Live. These are desktop viewport measurements, not physical-device layout acceptance. An attempted 390px override did not change the actual viewport; no mobile geometry claim is made.

Browser testing exposed and fixed an async callback compile error and a Radiology unavailable-status crash (the isolated server deliberately refuses the integrations API). Radiology native viewer/model operation is not accepted from this environment. Unit coverage includes selection, independent drafts, case idempotence/concurrency, closed-case refusal, removal without deleting already handed-off copies, collection bounds and message rejection. Current validation totals and build outcome are recorded in the stage report/PR. The separate exact reviewed-frame regression must not be replaced by successful local save evidence: the dedicated privacy run verifies OCR/manual black pixels in the approved image and consent bound to exact content/expiry.

The collection is origin/browser scoped: HTTPS localhost3247, HTTP127.0.0.13247, Preview3207 and different browsers do not share IndexedDB. No vault/database was copied across them. Physical iPhone capture/save evidence above belongs to its original HTTPS Chrome case; Android/Windows, ten-minute stability, rotation, offline pairing and certificate-free onboarding remain open.

Final release validation: 1649/1649 root tests; 34/34 camera tests; 17/17 dedicated privacy/material tests; default-off production build with TypeScript; diff whitespace check — all passed. Browser repeat-return acknowledgment: 786 ms from the explicit Return click to its success message, with exactly three module files; one desktop synthetic observation including automation overhead, not physical/network performance. From the compact module this flow uses four actions: expand file entry → Camera nearby → select a snapshot → Return. Model calls/wait: zero.
