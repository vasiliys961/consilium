# Camera nearby: user-facing connection requirement

Owner clarification, 12 December 2026: a manual certificate may be used for our supervised synthetic test, but ordinary users must not install certificates, enter IP/ports, or configure trust to use the camera. This supersedes treating the LC1a development certificate procedure as a product onboarding flow. It does not authorize a public deployment, a new external signaling service, TURN, or a change to the offline acceptance test.

## Intended interaction

On the workstation: Camera nearby → show a short-lived QR only when the selected connection route is ready. On the phone: open QR/link → Enable camera (explicit session sharing consent) → browser camera permission when required → live preview. No separate stream-consent checkbox. Still capture has its own session-scoped permission. Stop is visible on both the smartphone and computer. A connected, responsive pair renews its existing session automatically; unused QR expiry remains two minutes, and leaving/phone backgrounding/losing the session or pressing Stop must not automatically restart the camera. Physical proximity itself is not detected. Still capture remains separately permitted. The application prepares the connection, shows useful failure/recovery actions, and offers a local camera collection with explicit selection and destination. From a case or tool, selected material returns only through its explicit action. Camera permission and the decision to share are user actions; automatic connection must not silently enable either camera or microphone.

## Browser route with internet available — proposed, not implemented

Use an application-owned HTTPS origin with a publicly trusted certificate and automated issuance/renewal. The phone requires no added certificate profile. The installed workstation component establishes a scoped, short-lived pairing channel; the phone gets only its source capability, never a clinical case credential. A public service would at least see network/pairing metadata, so its exact boundary and deployment require separate review. Do not claim a browser-to-local HTTP/WebSocket call will work from this HTTPS page, and do not distribute one shared TLS private key with every desktop installation.

Keep the MediaStream/capture/persistence contract. Direct media within Wi-Fi is the intended path and still needs physical verification; a trusted page does not fix ICE, guest-network isolation, VPN restrictions, or the current zero-response failure. A public relay or TURN is not enabled by this proposal.

## Strict offline route — separate implementation decision

A newly opened iPhone Safari page on an arbitrary local IP cannot silently establish trust in a self-signed local server. For consumer offline operation, evaluate a signed phone companion installed once through the normal platform channel, with QR-based endpoint identity/key verification and encrypted local media. The exact transport and distribution are not yet selected or implemented. The app still needs applicable camera/local-network permissions.

An institution that already manages its devices can provision trust through its administrator/MDM. That is an institutional deployment option, not a certificate task imposed on every physician. Do not represent a cached web page/PWA as verified offline support without testing first pairing, DNS, certificate lifetime and recovery on the actual iPhone.

## Current state

LC1a remains an isolated synthetic prototype on3247. Its short-lived local CA is a development test mechanism only; no system trust is installed automatically. The original WebRTC route has not passed acceptance. A separately owner-approved local HTTPS frame experiment passes the desktop synthetic delivery/capture/save flow. Physical iPhone→ordinary Chrome/macOS image delivery is now confirmed (190 decoded frames); one physical still save/reopen without duplicates is confirmed; extended stability acceptance remains open. Existing file transfer is a distinct tested fallback. Preview3207 and production remain unchanged. Next product work must choose the online browser route or offline companion explicitly; do not quietly relax the offline/no-external-services gate.

References: [getUserMedia security and permission requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia#privacy_and_security); [Apple certificate trust and managed deployment](https://support.apple.com/en-us/102390); [Let's Encrypt on localhost certificates and shared private keys](https://letsencrypt.org/docs/certificates-for-localhost/).


## Platform targets and evidence

| Computer | Smartphone browser | Physical end-to-end result |
| --- | --- | --- |
| Windows | Android / Chrome | Not tested |
| Windows | iPhone / Safari | Not tested |
| macOS | Android / Chrome | Not tested |
| macOS | iPhone / Safari | WebRTC failed. HTTPS: live image confirmed in ordinary Chrome (190 decoded frames); one still save/reopen confirmed; ten-minute acceptance pending |

Use the same browser MediaStream/session/Stop contract on both operating systems; no macOS-only product assumption. The LC1a npm entry point no longer uses a POSIX-only environment assignment, but this is source portability, not a verified Windows installation. Desktop canvas and mocked peers are not Android, iPhone or Windows physical acceptance.

Covering the receiving computer with Safari/chat must not deliberately terminate its pair. Actual browser suspension/network loss may still end a session; no physical proximity detection or silent camera restart is promised.


## Independent capture and destination

The owner-requested prototype now separates Snapshot → Save snapshot in local collection → select snapshots → choose a tool or explicitly attach to the originating synthetic case. Opening a camera or tool never creates a clinical case or starts AI analysis. ECG, Images, Ultrasound, SonOpus and Radiology can receive selected stills; file-entry modules also expose Camera nearby beside existing phone upload and accept an explicit return. Other tools may open the independent collection and choose its destination. This is a still-image workflow; continuous clinical video analysis is not implemented.

Saved captures remain in the SAME browser and origin vault. Different ports, hostnames, HTTP/HTTPS or browsers have independent stores; the test does not copy clinical data across them. Product storage/retention policy and certificate-free pairing remain separate product work.
