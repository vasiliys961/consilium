# Consilium Live · LC1a

Owner authorized implementation on 12 December 2026. Scope: isolated Camera nearby pilot only; [accepted specification](https://chatgpt.com/space/page_f9aef8a85c388191a5cdacccf7e03be1). This does not close G-WORKSTATION/H5 or authorize clinical use.

## Isolation

- Worktree: `/Users/maxmobiles.ru/.codex/worktrees/live-camera-lc1a/consilium`; branch `chatgpt/consilium-live-camera-lc1a-20261212`, baseline `92546cb`.
- No install into active Preview3207, main, port3107, production, Hub runtime or existing PhoneImport/SonOpus. Independent dependency directory; no application `.env`/keys copied.
- Feature default off. `dev:live-camera` explicitly enables it in this checkout. The dedicated server denies application `/api/*` paths except five explicit file-transfer endpoints and serves only phone/asset paths to non-loopback clients; media is browser-to-browser, not a server video relay. No model or billing calls.
- Physician bootstrap is loopback-only with same-origin POST and HttpOnly/SameSite cookie; phone receives only a room capability. Invitation in URL fragment contains no case information, expires after two minutes, and is consumed only on explicit consent/claim. Role tokens and ICE payloads stay transient and are not logged.

## Current implementation

One fixed synthetic case, explicit phone stream consent and separate still-frame consent, microphone disabled, MediaStream preview, snapshot/retake/use, stable frame ID and captured time/resolution/source. Reuses `persistRadiologyMaterials` and source-byte hashing; no automatic case, image analysis or clip. Stop releases local tracks/peer immediately; remote endpoint stops on signal/poll or bounded timeout. Background/navigation ends the session; no automatic restart. Capture requires decoded frame progress, advancing sender progress and changing image content. Static scenes are conservatively blocked in this pilot; move the test target before capture.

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
