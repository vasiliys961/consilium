# Consilium Live · LC1a

Owner authorized implementation on 12 December 2026. Scope: isolated Camera nearby pilot only; [accepted specification](https://chatgpt.com/space/page_f9aef8a85c388191a5cdacccf7e03be1). This does not close G-WORKSTATION/H5 or authorize clinical use.

## Isolation

- Worktree: `/Users/maxmobiles.ru/.codex/worktrees/live-camera-lc1a/consilium`; branch `chatgpt/consilium-live-camera-lc1a-20261212`, baseline `92546cb`.
- No install into active Preview3207, main, port3107, production, Hub runtime or existing PhoneImport/SonOpus. Independent dependency directory; no application `.env`/keys copied.
- Feature default off. `dev:live-camera` explicitly enables it in this checkout. The dedicated server denies every application `/api/*` path and serves only phone/asset paths to non-loopback clients; media is browser-to-browser, not a server video relay. No model or billing calls.
- Physician bootstrap is loopback-only with same-origin POST and HttpOnly/SameSite cookie; phone receives only a room capability. Invitation in URL fragment contains no case information, expires after two minutes, and is consumed only on explicit consent/claim. Role tokens and ICE payloads stay transient and are not logged.

## Current implementation

One fixed synthetic case, explicit phone stream consent and separate still-frame consent, microphone disabled, MediaStream preview, snapshot/retake/use, stable frame ID and captured time/resolution/source. Reuses `persistRadiologyMaterials` and source-byte hashing; no automatic case, image analysis or clip. Stop releases local tracks/peer immediately; remote endpoint stops on signal/poll or bounded timeout. Background/navigation ends the session; no automatic restart. Capture requires decoded frame progress, advancing sender progress and changing image content. Static scenes are conservatively blocked in this pilot; move the test target before capture.

Ten UI languages and isolated help are included. Old QR transfer and SonOpus sources are not edited. Local HTTP mode is **only** for synthetic desktop tests; it binds loopback and is not a phone-camera fallback. A synthetic canvas sender and address-free counters are visible only in that mode.

## Run

- Desktop synthetic transport test: `LC_TEST_HTTP=1 LC_PORT=3247 npm run dev:live-camera`, then `http://127.0.0.1:3247/live-camera`.
- Real LAN test: `LC_TLS_KEY=... LC_TLS_CERT=... LC_PHONE_ORIGIN=https://LAN-IP:3247 npm run dev:live-camera`. Physician opens `https://localhost:3247/live-camera`; phone opens the short-lived QR link. Both must trust the certificate; no browser-warning bypass.
- Optional `node --require ./scripts/openrouter-only.cjs scripts/live-camera/prepare-tls.mjs LAN-IP` generates a short-lived local CA with name constraints restricted to localhost/loopback/current LAN IP, and a leaf certificate. It never installs trust or changes OS/network settings. Runtime keys/certificates are git-ignored. Only the public `Consilium-LC1a-Test-CA.cer` may be transferred to the iPhone, never a key.
- Installing trust on Mac/iPhone is a separate explicit user action. iPhone manual installation does not itself enable SSL trust: [Apple instructions](https://support.apple.com/en-us/102390). Remove the test trust/profile after acceptance. [Camera secure-context requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [frame callback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback).

## Evidence and remaining acceptance

Automated: 7 LC1a tests passed (HTTP origin/roles, token expiry/replay, consent, immutable case, timeout, freshness, idempotent saved artifact and localization). Full root suite 1622/1622 passed at the first implementation checkpoint; root TypeScript passed. New PNG-dimension validation and diagnostic additions are rechecked before final delivery.

Observed browser boundary: QR/claim and SDP/host-candidate signaling work in the test harness; a video track arrives. Both in-app browser and ordinary Chrome tests ended in ICE failure before decoded frames. No successful live stream, snapshot from a live stream, latency acceptance or physical-phone success is claimed. Failure stopped the session and left Snapshot disabled. This is an unresolved transport acceptance issue, not proof of a network/environment cause. Investigate the address-free ICE/pair diagnostics.

User identified iPhone/Safari for physical acceptance. Still required: trusted HTTPS on both devices, one Wi-Fi with external internet/mobile data off, three pairings and ten-minute moving target, real refusal/rotation/background/outage/Stop/expired/foreign-case tests, frame saved exactly once in original case after reload, and measured first-frame/snapshot/Stop timing. Mocks and desktop canvas streams do not replace this acceptance. No paid services, TURN, clip, Telegram, translator or protocol work.
