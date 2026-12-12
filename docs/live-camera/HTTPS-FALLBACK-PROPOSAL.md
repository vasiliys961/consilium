# Proposed local HTTPS fallback for Camera nearby

Status: proposal only; not implemented or enabled. Requires owner decision because the original LC1a specification selects one-way WebRTC with local signaling. No external service, TURN, cloud video, dependency installation, OS permission change or production deployment is authorized by this document.

## Reproduced obstacle

A physical iPhone showed its camera preview but no computer image was confirmed. The receiver's retained trace recorded owner_connection_failed, a host/host UDP candidate pair with240 requests and0 responses, no selected pair and no decoded frames. Earlier independent two-peer canvas probes also produced zero decoded frames/responses in both the in-app browser and ordinary Chrome. This is an observed connection failure, not a proven router/VPN/macOS root cause.

Read-only checks: five configured system VPN connections disconnected; system firewall/block-all disabled; default/LAN route en0; visible Chrome and ChatGPT local-network permissions enabled. No setting was changed. Do not keep asking the physician for identical QR retries without a new testable change.

## Reviewable proposed behavior

1. Keep one short-lived QR, one source/receiver, explicit phone-camera sharing and separate still-image permission. No laptop camera or microphone request. Explicit Stop never auto-restarts.
2. If approved, implement a separately gated local HTTPS transport in the existing isolated process. The phone sends bounded current-frame data only to the paired computer's local service; the receiver presents a MediaStream through a canvas adapter, preserving the capture/persistence interface. Do not present this mode as the original WebRTC transport.
3. No external server, internet media relay, model, recording, disk persistence or patient data in tests. Only the current bounded frame resides transiently in computer RAM; overwrite/drop stale frames and delete on Stop, timeout or case change. Separate phone/physician capabilities remain role-scoped, same-origin, single-use and fixed to the original case. No reuse of the long-lived legacy file-transfer token.
4. Preserve actual decoded-frame freshness and sender progress gates; fail closed on frozen/old frames. Describe the real encoding, dimensions and acquisition time. A frame from this transport is not an original diagnostic study; no clinical validation claim.
5. Verify a synthetic browser-to-API-to-receiver flow before a further physical request. Then verify the real iPhone and later Android/Windows targets, including Stop both ways, disappearance, orientation, duplicate save and10-minute stability. No offline/automatic-certificate claim follows from this fallback: trusted HTTPS setup is a separate unresolved product requirement.

Decision required: whether to extend the WebRTC-only LC1a scope to this local HTTPS transport. Until then the existing explicit file-transfer fallback remains available, and live camera acceptance remains open.


Read-only coordinator review supports a separate experiment after owner approval, not acceptance of the WebRTC route. Proposed initial enforced bounds: at most4 frames/second,256KiB per frame, one upload and one receiver request in flight, one latest frame per room in RAM, frame TTL1500ms; refuse excess work rather than queue. These values are experiment limits to validate, not measured performance guarantees. Label the transport explicitly; do not switch a user to it silently. Prove stale/late frames cannot re-enable capture or revive a stopped session. First synthetic flow, then one short physical iPhone test.
