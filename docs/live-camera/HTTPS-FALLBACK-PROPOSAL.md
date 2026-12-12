# Local HTTPS experiment for Camera nearby

Status: separately approved by the owner on 12 December 2026 and implemented behind `LC_LOCAL_FRAMES=1` in the isolated3247 process. The original LC1a WebRTC acceptance remains open. No external service, TURN, cloud video, dependency installation, OS permission change or production deployment is authorized by this document.

## Reproduced obstacle

A physical iPhone showed its camera preview but no computer image was confirmed. The receiver's retained trace recorded owner_connection_failed, a host/host UDP candidate pair with240 requests and0 responses, no selected pair and no decoded frames. Earlier independent two-peer canvas probes also produced zero decoded frames/responses in both the in-app browser and ordinary Chrome. This is an observed connection failure, not a proven router/VPN/macOS root cause.

Read-only checks: five configured system VPN connections disconnected; system firewall/block-all disabled; default/LAN route en0; visible Chrome and ChatGPT local-network permissions enabled. No setting was changed. Do not keep asking the physician for identical QR retries without a new testable change.

## Reviewable proposed behavior

1. Keep one short-lived QR, one source/receiver, explicit phone-camera sharing and separate still-image permission. No laptop camera or microphone request. Explicit Stop never auto-restarts.
2. Implemented as a separately gated local HTTPS transport in the existing isolated process. The phone sends bounded current-frame data only to the paired computer's local service; the receiver presents a MediaStream through a canvas adapter, preserving the capture/persistence interface. Do not present this mode as the original WebRTC transport.
3. No external server, internet media relay, model, recording, disk persistence or patient data in tests. Only the current bounded frame resides transiently in computer RAM; overwrite/drop stale frames and delete on Stop, timeout or case change. Separate phone/physician capabilities remain role-scoped, same-origin, single-use and fixed to the original case. No reuse of the long-lived legacy file-transfer token.
4. Preserve actual decoded-frame freshness and sender progress gates; fail closed on frozen/old frames. Describe the real encoding, dimensions and acquisition time. A frame from this transport is not an original diagnostic study; no clinical validation claim.
5. Verify a synthetic browser-to-API-to-receiver flow before a further physical request. Then verify the real iPhone and later Android/Windows targets, including Stop both ways, disappearance, orientation, duplicate save and10-minute stability. No offline/automatic-certificate claim follows from this fallback: trusted HTTPS setup is a separate unresolved product requirement.

Owner decision received: yes to this separate local HTTPS experiment. The existing explicit file-transfer fallback remains available. Neither physical phone acceptance nor certificate-free product onboarding is closed by this decision.


Read-only coordinator review supports a separate experiment after owner approval, not acceptance of the WebRTC route. Proposed initial enforced bounds: at most4 frames/second,256KiB per frame, one upload and one receiver request in flight, one latest frame per room in RAM, frame TTL1500ms; refuse excess work rather than queue. These values are experiment limits to validate, not measured performance guarantees. Label the transport explicitly; do not switch a user to it silently. Prove stale/late frames cannot re-enable capture or revive a stopped session. First synthetic flow, then one short physical iPhone test.


## Implemented boundary and evidence

The explicitly selected room transport is bound into its single-use invitation. A mismatched claim does not consume the invitation. The default remains WebRTC; no silent switch occurs. The server flag and visible localized experiment notice are required.

The phone encodes bounded JPEG frames (up to1280×720,256KiB); the receiver decodes those actual JPEG bytes and presents a canvas MediaStream to the existing PNG capture/persistence path. Upload and pull use a300ms loop with at most one request in flight per direction; the server additionally enforces250ms between requests. Only the latest frame is retained in RAM, with a1500ms timer; Stop/expiry deletes the room and pixels. Temporary encoding/decoding/network buffers are bounded; garbage collection is not secure erasure. No stream is recorded, logged or written to disk. Explicit Use saves the selected PNG in the local case, including the real transport/source encoding.

The first camera image has a30-second grace after the phone claims the QR (to allow the permission interaction). QR scanning itself does not trip an eight-second media-loss watchdog; the server still expires an unused QR after two minutes. Once frames arrive, eight seconds without a transfer or successful control poll ends the session. A current fresh decoded/acknowledged frame and separate still consent remain necessary to capture; frozen/stale/late data cannot revive an ended room.

Actual desktop synthetic browser flow (12 December):

- The sender was a moving canvas in a browser iframe, not an iPhone or Android. Receiver diagnostics showed28 decoded frames, sourceFresh/receiverReady/captureFresh true.
- A640×360 PNG was captured and saved once in the original synthetic case. Reload showed exactly one attachment with that ID.
- A second pairing became Live in905ms from the synthetic start click to the observed UI; Snapshot remained disabled without still consent.
- Snapshot to visible preview:281ms. Source Stop to receiver Stopped:314ms; receiver Stop to source Stopped:293ms. These are desktop tool-observation timings, not physical phone benchmarks.
- No model or cloud-media request was made.28 LC tests passed, including binary HTTP, roles, deadlines, rate/size/dimension/sequence bounds, latest-only TTL, late commits, consent and provenance.

At this initial synthetic checkpoint physical verification remained open. Later iPhone/Safari to ordinary Chrome/macOS live imagery and one still save/reopen were confirmed; see LC1A.md. All Android/Windows combinations, rotation, outage/offline pairing and ten-minute physical stability remain unverified for this transport. Use the same QR/start/Stop contract across target platforms; see PRODUCT-CONNECTION.md. The supervised local certificate remains a test-only prerequisite, not the ordinary-user installation flow.


### Owner scope extension: independent collection

After the physical save test, the owner explicitly requested standalone capture and later destination selection. The local collection now implements that extension without any external service: optional case context, explicit saved stills, selected module drafts and capability-bound return to the originating tool. The fixed capture context is provenance and does not create a clinical case. See LC1A.md for synthetic browser evidence and limits; existing live transport/session/consent/freshness requirements remain unchanged.
